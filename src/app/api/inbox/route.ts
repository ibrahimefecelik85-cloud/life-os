// Gelen kutusu uç noktası.
//
// POST  (herkese açık, şifresiz) → içe aktarma JSON'unu gelen kutusuna bırakır.
//       Gerçek verilere hiçbir şey yazmaz; uygulamada onaylanana kadar sadece bekler.
//       Cevap sadece { ok: true } ya da hata: hiçbir veri geri okunamaz.
// GET    (x-sync-password) → bekleyen öğeler (uygulama okur)
// DELETE (x-sync-password) ?id=<id> → öğeyi kaldırır (onaylandı ya da reddedildi)
//
// Biçim ve sınırlar: src/lib/inbox/schema.ts, src/lib/inbox/store.ts
import { createHash } from "node:crypto";
import { INBOX_LIMITS, validateInboxPayload } from "@/lib/inbox/schema";
import { addItem, checkRate, deleteItem, listItems } from "@/lib/inbox/store";
import { passwordOk, syncPasswordConfigured } from "@/lib/sync/auth";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: NO_STORE });
const error = (message: string, status: number) => json({ ok: false, error: message }, status);

/** IP adresinin kısa özeti (adresin kendisi hiçbir yerde saklanmaz). Vercel bu başlıkları kendisi yazar. */
function ipKey(req: Request): string {
  const ip = req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  return createHash("sha256").update(`lifeos-inbox:${ip}`).digest("hex").slice(0, 16);
}

/** Gövdeyi en fazla `max` bayt okur; aşarsa null */
async function readLimited(req: Request, max: number): Promise<string | null> {
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > max) return null;
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks));
}

export async function POST(req: Request) {
  // Sadece application/json: tarayıcıdaki başka bir site bunu ön kontrol (CORS) olmadan gönderemez
  if (!(req.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) {
    return error("Content-Type: application/json olmalı.", 415);
  }

  // Sınır, gövde okunmadan ve doğrulanmadan önce: geçersiz denemeler de sayılır
  const rate = await checkRate(ipKey(req));
  if (!rate.ok) return error(rate.reason, 429);

  let text: string | null;
  try {
    text = await readLimited(req, INBOX_LIMITS.maxBodyBytes);
  } catch {
    return error("Gövde UTF-8 olmalı.", 400);
  }
  if (text === null) return error(`İstek en fazla ${INBOX_LIMITS.maxBodyBytes} bayt olabilir.`, 413);

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return error("Geçerli bir JSON değil.", 400);
  }

  const result = validateInboxPayload(body);
  if (!result.ok) return error(result.error, 400);

  const added = await addItem(result.payload);
  if (!added.ok) return error(added.reason, 429);
  return json({ ok: true }, 202);
}

function authorize(req: Request): Response | null {
  if (!syncPasswordConfigured()) return error("Sunucuda SYNC_PASSWORD ayarlanmamış.", 503);
  if (!passwordOk(req.headers.get("x-sync-password"))) return error("Şifre yanlış.", 401);
  return null;
}

export async function GET(req: Request) {
  const denied = authorize(req);
  if (denied) return denied;
  return json({ ok: true, items: await listItems() });
}

export async function DELETE(req: Request) {
  const denied = authorize(req);
  if (denied) return denied;
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!/^[0-9a-f-]{36}$/.test(id)) return error("Geçersiz kimlik.", 400);
  await deleteItem(id);
  return json({ ok: true });
}
