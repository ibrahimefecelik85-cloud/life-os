"use client";
// Gelen kutusunu okuma/silme (cihaz tarafı). Bulut senkronunun şifresiyle çalışır:
// senkron bu cihazda bağlı değilse gelen kutusu da okunamaz.
import type { InboxItem } from "@/lib/inbox/schema";
import { getSyncPassword } from "@/features/sync/engine";

export type { InboxItem };

const headers = (password: string) => ({ "x-sync-password": encodeURIComponent(password) });

/** Bekleyen öğeler; senkron bağlı değilse null */
export async function fetchInbox(): Promise<InboxItem[] | null> {
  const password = getSyncPassword();
  if (!password) return null;
  const res = await fetch("/api/inbox", { headers: headers(password), cache: "no-store" });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? `Sunucu hatası (${res.status})`);
  return (body.items ?? []) as InboxItem[];
}

/** Öğeyi sunucudan kaldırır (onaydan ya da retten sonra) */
export async function removeInboxItem(id: string): Promise<void> {
  const password = getSyncPassword();
  if (!password) throw new Error("Bulut senkronu bağlı değil.");
  const res = await fetch(`/api/inbox?id=${encodeURIComponent(id)}`, { method: "DELETE", headers: headers(password) });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Sunucu hatası (${res.status})`);
  }
}
