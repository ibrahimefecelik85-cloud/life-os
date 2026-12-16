// Sunucu tarafı şifre kontrolü (bulut senkronu ve gelen kutusunu okuma/silme için).
import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

/** Baştaki/sondaki boşluklar ve Vercel'e yanlışlıkla eklenen tırnaklar yok sayılır. */
const clean = (s: string) => s.trim().replace(/^["']|["']$/g, "").trim();

export const syncPasswordConfigured = () => Boolean(process.env.SYNC_PASSWORD);

/** Şifre karşılaştırması (süre farkından şifre tahmin edilemesin diye sabit zamanlı). */
export function passwordOk(given: string | null): boolean {
  const expected = process.env.SYNC_PASSWORD ? clean(process.env.SYNC_PASSWORD) : "";
  try {
    given = given ? clean(decodeURIComponent(given)) : ""; // cihaz şifreyi kodlayarak gönderir
  } catch {
    return false;
  }
  if (!expected || !given) return false;
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}
