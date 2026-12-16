// Gelen kutusu (POST /api/inbox) için KATI doğrulama.
//
// Kabul edilen tek biçim, uygulamanın JSON içe aktarma biçimidir (bkz. features/budget/import.ts):
//   { version: 1, exportedAt?, label?, subscriptions?, expenses?, incomes?, exams? }
// Kurallar:
//   - Bilinmeyen alan, yanlış tür, sınır dışı değer → tüm istek reddedilir (kısmi kabul yok)
//   - Her listenin ve her metnin uzunluğu sınırlı; tutar, tarih ve saat biçimleri sıkı
//   - En az bir liste dolu olmalı
// Sunucu, doğrulanan alanlardan YENİDEN kurulan nesneyi saklar; gelen metin olduğu gibi saklanmaz.
// Bu dosya hem sunucuda hem testlerde çalışır (tarayıcıya/sunucuya özel bir şey kullanmaz).

export const INBOX_LIMITS = {
  maxBodyBytes: 128_000,
  maxSubscriptions: 50,
  maxExpenses: 600,
  maxIncomes: 200,
  maxExams: 50,
  maxAmount: 10_000_000,
  minYear: 2020,
  maxYear: 2035,
  text: 100, // ad, yer, kaynak, kategori, başlık
  shortText: 60, // salon, banka/hesap adı
  note: 200,
  label: 80,
} as const;

export interface InboxSubscription {
  name: string;
  amount: number;
  currency: "TRY";
  period: "monthly";
  billingDay: number | null;
  note?: string;
}
export interface InboxExpense {
  date: string;
  merchant: string;
  category: string;
  amount: number;
  currency: "TRY";
  source?: string;
}
export interface InboxIncome {
  date: string;
  source: string;
  category: string;
  amount: number;
  currency: "TRY";
  account?: string;
}
export interface InboxExam {
  title: string;
  date: string;
  time: string | null;
  location: string | null;
  note: string | null;
}
export interface InboxPayload {
  version: 1;
  exportedAt?: string;
  /** Gönderenin yazdığı kısa açıklama (ör. "Ziraat 1–16 Aralık"). DOĞRULANMAMIŞTIR. */
  label?: string;
  subscriptions?: InboxSubscription[];
  expenses?: InboxExpense[];
  incomes?: InboxIncome[];
  exams?: InboxExam[];
}

/** Gelen kutusundaki bir öğe (sunucu kimlik ve zaman ekler) */
export interface InboxItem {
  id: string;
  receivedAt: number;
  payload: InboxPayload;
}

export type ValidationResult = { ok: true; payload: InboxPayload } | { ok: false; error: string };

class Invalid extends Error {}
const fail = (path: string, msg: string): never => {
  throw new Invalid(`${path}: ${msg}`);
};

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

function onlyKeys(o: Obj, allowed: readonly string[], path: string) {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) fail(path, `bilinmeyen alan "${k.slice(0, 30)}"`);
}

// Kontrol karakterleri (satır sonu dahil) ve görünmez yön/biçim karakterleri yasak
const BAD_CHARS = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/;

function text(v: unknown, path: string, max: number): string {
  if (typeof v !== "string") return fail(path, "metin olmalı");
  const s = v.trim();
  if (!s) fail(path, "boş olamaz");
  if (s.length > max) fail(path, `en fazla ${max} karakter`);
  if (BAD_CHARS.test(s)) fail(path, "izin verilmeyen karakter");
  return s;
}
const optText = (v: unknown, path: string, max: number) => (v === undefined ? undefined : text(v, path, max));
const nullableText = (v: unknown, path: string, max: number) => (v === null || v === undefined ? null : text(v, path, max));

function date(v: unknown, path: string): string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return fail(path, "YYYY-MM-DD biçiminde olmalı");
  const [y, m, d] = v.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) fail(path, "geçersiz tarih");
  if (y < INBOX_LIMITS.minYear || y > INBOX_LIMITS.maxYear) fail(path, `yıl ${INBOX_LIMITS.minYear}–${INBOX_LIMITS.maxYear} arasında olmalı`);
  return v;
}

function amount(v: unknown, path: string): number {
  if (typeof v !== "number" || !Number.isFinite(v)) return fail(path, "sayı olmalı");
  if (v <= 0 || v > INBOX_LIMITS.maxAmount) fail(path, `0'dan büyük, en fazla ${INBOX_LIMITS.maxAmount} olmalı`);
  if (Math.abs(Math.round(v * 100) - v * 100) > 1e-6) fail(path, "en fazla 2 ondalık basamak");
  return Math.round(v * 100) / 100;
}

function literal<T extends string>(v: unknown, expected: T, path: string): T {
  if (v !== expected) fail(path, `"${expected}" olmalı`);
  return expected;
}

function list(v: unknown, path: string, max: number): unknown[] | undefined {
  if (v === undefined) return undefined;
  if (!Array.isArray(v)) return fail(path, "liste olmalı");
  if (v.length > max) fail(path, `en fazla ${max} kayıt`);
  return v;
}

function item(v: unknown, path: string, keys: readonly string[]): Obj {
  if (!isObj(v)) return fail(path, "nesne olmalı");
  onlyKeys(v, keys, path);
  return v;
}

export function validateInboxPayload(body: unknown): ValidationResult {
  try {
    const L = INBOX_LIMITS;
    if (!isObj(body)) fail("$", "JSON nesnesi olmalı");
    const b = body as Obj;
    onlyKeys(b, ["version", "exportedAt", "label", "subscriptions", "expenses", "incomes", "exams"], "$");
    if (b.version !== 1) fail("version", "1 olmalı");

    const out: InboxPayload = { version: 1 };
    if (b.exportedAt !== undefined) out.exportedAt = date(b.exportedAt, "exportedAt");
    if (b.label !== undefined) out.label = text(b.label, "label", L.label);

    const subs = list(b.subscriptions, "subscriptions", L.maxSubscriptions);
    if (subs)
      out.subscriptions = subs.map((raw, i) => {
        const p = `subscriptions[${i}]`;
        const o = item(raw, p, ["name", "amount", "currency", "period", "billingDay", "note"]);
        const day = o.billingDay;
        if (day !== null && !(typeof day === "number" && Number.isInteger(day) && day >= 1 && day <= 31)) {
          fail(`${p}.billingDay`, "1–31 arası tam sayı ya da null olmalı");
        }
        const note = optText(o.note, `${p}.note`, L.note);
        return {
          name: text(o.name, `${p}.name`, L.text),
          amount: amount(o.amount, `${p}.amount`),
          currency: literal(o.currency, "TRY", `${p}.currency`),
          period: literal(o.period, "monthly", `${p}.period`),
          billingDay: (day as number | null) ?? null,
          ...(note ? { note } : {}),
        };
      });

    const exps = list(b.expenses, "expenses", L.maxExpenses);
    if (exps)
      out.expenses = exps.map((raw, i) => {
        const p = `expenses[${i}]`;
        const o = item(raw, p, ["date", "merchant", "category", "amount", "currency", "source"]);
        const source = optText(o.source, `${p}.source`, L.shortText);
        return {
          date: date(o.date, `${p}.date`),
          merchant: text(o.merchant, `${p}.merchant`, L.text),
          category: text(o.category, `${p}.category`, L.text),
          amount: amount(o.amount, `${p}.amount`),
          currency: literal(o.currency, "TRY", `${p}.currency`),
          ...(source ? { source } : {}),
        };
      });

    const incs = list(b.incomes, "incomes", L.maxIncomes);
    if (incs)
      out.incomes = incs.map((raw, i) => {
        const p = `incomes[${i}]`;
        const o = item(raw, p, ["date", "source", "category", "amount", "currency", "account"]);
        const account = optText(o.account, `${p}.account`, L.shortText);
        return {
          date: date(o.date, `${p}.date`),
          source: text(o.source, `${p}.source`, L.text),
          category: text(o.category, `${p}.category`, L.text),
          amount: amount(o.amount, `${p}.amount`),
          currency: literal(o.currency, "TRY", `${p}.currency`),
          ...(account ? { account } : {}),
        };
      });

    const exams = list(b.exams, "exams", L.maxExams);
    if (exams)
      out.exams = exams.map((raw, i) => {
        const p = `exams[${i}]`;
        const o = item(raw, p, ["title", "date", "time", "location", "note"]);
        const time = o.time === null || o.time === undefined ? null : o.time;
        if (time !== null && !(typeof time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(time))) {
          fail(`${p}.time`, '"HH:MM" ya da null olmalı');
        }
        return {
          title: text(o.title, `${p}.title`, L.text),
          date: date(o.date, `${p}.date`),
          time: time as string | null,
          location: nullableText(o.location, `${p}.location`, L.shortText),
          note: nullableText(o.note, `${p}.note`, L.note),
        };
      });

    const total = (out.subscriptions?.length ?? 0) + (out.expenses?.length ?? 0) + (out.incomes?.length ?? 0) + (out.exams?.length ?? 0);
    if (total === 0) fail("$", "en az bir kayıt olmalı (subscriptions, expenses, incomes ya da exams)");
    return { ok: true, payload: out };
  } catch (e) {
    if (e instanceof Invalid) return { ok: false, error: e.message };
    throw e;
  }
}
