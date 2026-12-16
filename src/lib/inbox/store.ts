// Gelen kutusunun sunucu deposu (Upstash Redis; ayarlı değilse geçici bellek).
//
// Gerçek verilere (senkron kayıtları) DOKUNMAZ: ayrı anahtarlarda durur.
//   lifeos:inbox:ids        → bekleyen öğe kimlikleri (liste)
//   lifeos:inbox:item:<id>  → { id, receivedAt, payload }  (14 gün sonra kendiliğinden silinir)
//   lifeos:inbox:rate:...   → istek sayaçları (süreli)
import "server-only";
import { randomUUID } from "node:crypto";
import { Redis } from "@upstash/redis";
import type { InboxItem, InboxPayload } from "./schema";

export const INBOX_POLICY = {
  maxPending: 20, // kutuda aynı anda en fazla bu kadar öğe
  ttlSeconds: 14 * 24 * 3600, // onaylanmayan/reddedilmeyen öğe 14 gün sonra silinir
  perIpPerHour: 10,
  globalPerHour: 30,
  globalPerDay: 100,
} as const;

const IDS = "lifeos:inbox:ids";
const ITEM = (id: string) => `lifeos:inbox:item:${id}`;

const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
const redis = url && token ? new Redis({ url, token }) : null;

// ---- Bellek (sadece bilgisayarda npm run dev için) ----
const mem = { items: new Map<string, InboxItem>(), counters: new Map<string, { n: number; until: number }>() };

/** Sayaç: pencerede kaçıncı istek olduğunu döndürür */
async function hit(key: string, windowSeconds: number): Promise<number> {
  if (!redis) {
    const now = Date.now();
    const c = mem.counters.get(key);
    const next = c && c.until > now ? { n: c.n + 1, until: c.until } : { n: 1, until: now + windowSeconds * 1000 };
    mem.counters.set(key, next);
    return next.n;
  }
  const n = await redis.incr(key);
  if (n === 1) await redis.expire(key, windowSeconds);
  return n;
}

export type RateResult = { ok: true } | { ok: false; reason: string };

/** İstek sınırları. `ipKey`: IP adresinin özeti (adresin kendisi saklanmaz). */
export async function checkRate(ipKey: string): Promise<RateResult> {
  const hour = Math.floor(Date.now() / 3_600_000);
  const day = Math.floor(Date.now() / 86_400_000);
  // Sıra önemli: önce IP sınırı, böylece tek bir kaynak genel kotayı tek başına bitiremez
  if ((await hit(`lifeos:inbox:rate:ip:${ipKey}:${hour}`, 3600)) > INBOX_POLICY.perIpPerHour) {
    return { ok: false, reason: "Bu kaynaktan saatlik istek sınırı doldu." };
  }
  if ((await hit(`lifeos:inbox:rate:h:${hour}`, 3600)) > INBOX_POLICY.globalPerHour) {
    return { ok: false, reason: "Saatlik istek sınırı doldu." };
  }
  if ((await hit(`lifeos:inbox:rate:d:${day}`, 86_400)) > INBOX_POLICY.globalPerDay) {
    return { ok: false, reason: "Günlük istek sınırı doldu." };
  }
  return { ok: true };
}

/** Bekleyen öğeler (süresi dolanlar listeden de temizlenir), eskiden yeniye */
export async function listItems(): Promise<InboxItem[]> {
  if (!redis) return [...mem.items.values()].sort((a, b) => a.receivedAt - b.receivedAt);
  const ids = await redis.lrange<string>(IDS, 0, -1);
  if (ids.length === 0) return [];
  const rows = await redis.mget<(InboxItem | null)[]>(...ids.map(ITEM));
  const items: InboxItem[] = [];
  for (const [i, row] of rows.entries()) {
    if (row) items.push(row);
    else await redis.lrem(IDS, 0, ids[i]); // 14 günü dolmuş
  }
  return items.sort((a, b) => a.receivedAt - b.receivedAt);
}

/** Yeni öğe ekler. Kutu doluysa eklemez (eski öğeleri ASLA silip yer açmaz). */
export async function addItem(payload: InboxPayload): Promise<{ ok: true } | { ok: false; reason: string }> {
  const pending = await listItems();
  if (pending.length >= INBOX_POLICY.maxPending) return { ok: false, reason: "Gelen kutusu dolu." };
  const item: InboxItem = { id: randomUUID(), receivedAt: Date.now(), payload };
  if (!redis) {
    mem.items.set(item.id, item);
    return { ok: true };
  }
  await redis.set(ITEM(item.id), item, { ex: INBOX_POLICY.ttlSeconds });
  await redis.rpush(IDS, item.id);
  return { ok: true };
}

export async function deleteItem(id: string): Promise<void> {
  if (!redis) {
    mem.items.delete(id);
    return;
  }
  await redis.del(ITEM(id));
  await redis.lrem(IDS, 0, id);
}
