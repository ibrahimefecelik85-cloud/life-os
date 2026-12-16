// Bütçe JSON içe aktarma (ör. banka ekstresinden çıkarılmış abonelikler ve harcamalar).
//
// Dosya biçimi (version 1):
//   { version: 1, exportedAt: "YYYY-MM-DD",
//     subscriptions: [{ name, amount, currency: "TRY", period: "monthly", billingDay: number|null, note? }],
//     expenses:      [{ date: "YYYY-MM-DD", merchant, category, amount, currency: "TRY", source }],
//     incomes?:      [{ date: "YYYY-MM-DD", source, category, amount, currency: "TRY", account }],   ← isteğe bağlı
//     exams?:        [{ title, date: "YYYY-MM-DD", time: "HH:MM"|null, location|null, note|null }] }  ← isteğe bağlı
//
// - Abonelikler → sabit giderler (recurring), harcamalar → normal harcamalar (expenses), gelirler → gelirler (incomes).
// - Sınavlar → Dersler > Teslimler (assessments). Başlığın başındaki ders koduyla ("MATH 104 bütünleme") derse bağlanır;
//   ders bulunamazsa takvime genel etkinlik olarak eklenir. Tarihi geçmiş sınavlar eklenmez ve içe aktarırken
//   uygulamadaki geçmiş sınav/quiz'ler silinir (bkz. courses/exams.ts).
// - Aynı dosya iki kez yüklenirse tekrar eklenmez: her kaydın kimliği içeriğinden üretilir
//   (harcama/gelir: tarih + yer/kaynak + tutar + kategori + dosyadaki sırası; abonelik: adı). Var olan kimlik atlanır,
//   böylece uygulamada sonradan düzenlediğin kayıtlar da ezilmez.
// - Dosyadaki kategori uygulamada yoksa (büyük/küçük harf fark etmez) yeni kategori olarak eklenir.
import { addMonths, format, isValid, parseISO } from "date-fns";
import { db } from "@/lib/db";
import { newId } from "@/lib/id";
import { hashOf } from "@/lib/sync/protocol";
import type { Assessment, CalendarEvent, Expense, ExpenseCategory, Income, RecurringItem } from "@/types";
import { pastExamIds } from "@/features/courses/exams";
import { monthKey } from "./api";

// ---- Dosyadaki ham kayıtlar ----
interface RawSubscription {
  name: string;
  amount: number;
  billingDay: number | null;
}
interface RawExpense {
  date: string;
  merchant: string;
  category: string;
  amount: number;
}
interface RawExam {
  title: string;
  date: string;
  time: string | null;
  location: string | null;
  note: string | null;
}
interface RawIncome {
  date: string;
  source: string;
  category: string;
  amount: number;
}

/** Dosya kategorisi → uygulamadaki karşılığı (varsa). Anahtarlar küçük harf. */
const ALIASES: Record<string, string> = { "yeme-içme": "yemek", "yeme içme": "yemek" };
/** Yeni oluşturulacak kategoriler için simge */
const EMOJIS: Record<string, string> = {
  "yeme-içme": "🍽️",
  abonelik: "🔁",
  alışveriş: "🛍️",
  "para gönderme": "💸",
  fatura: "🧾",
  okul: "📚",
  sağlık: "💊",
  eğitim: "🎓",
  diğer: "📦",
};
const SUBSCRIPTION_CATEGORY = "Abonelik";

/** Başlığın başındaki ders kodu: "MATH 104 bütünleme", "CE112 ..." */
const COURSE_CODE_RE = /^([A-Za-zÇĞİÖŞÜçğıöşü]{2,6})\s*(\d{3}[A-Za-z]?)\b/;
const codeKey = (code: string) => code.replace(/\s+/g, "").toLocaleUpperCase("tr-TR");
const norm = (s: string) => s.trim().toLocaleLowerCase("tr-TR").replace(/\s+/g, " ");
const isDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && isValid(parseISO(s));
const money = (n: number) => Math.round(n * 100) / 100;

export interface ImportPlan {
  expenses: Expense[]; // eklenecekler (yeni olanlar)
  incomes: Income[];
  recurring: RecurringItem[];
  exams: Assessment[]; // derse bağlanan sınavlar
  examEvents: CalendarEvent[]; // dersi bulunamayanlar (takvime)
  skippedExams: number; // zaten var
  pastExamsInFile: number; // dosyada tarihi geçmiş olanlar (eklenmez)
  totalExams: number;
  /** İçe aktarınca silinecek, uygulamadaki tarihi geçmiş sınav/quiz kimlikleri */
  removePastExamIds: string[];
  newCategories: ExpenseCategory[];
  skippedExpenses: number; // zaten var olanlar
  skippedSubscriptions: number;
  skippedIncomes: number;
  totalExpenses: number; // dosyadaki geçerli kayıt sayısı
  totalSubscriptions: number;
  totalIncomes: number;
  expenseSum: number; // eklenecek harcamaların toplamı
  incomeSum: number; // eklenecek gelirlerin toplamı
  dateRange: [string, string] | null;
  /** Aboneliklerin hangi aydan itibaren otomatik ekleneceği ("yyyy-MM") */
  recurringFrom: string;
  warnings: string[];
}

/** Dosyayı okur, doğrular ve ne ekleneceğini hesaplar. Veritabanına YAZMAZ. */
export async function planImport(text: string, now: Date): Promise<ImportPlan> {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("Dosya okunamadı: geçerli bir JSON değil.");
  }
  if (!data || typeof data !== "object") throw new Error("Dosya boş ya da biçimi tanınmadı.");
  const d = data as Record<string, unknown>;
  if (d.version !== 1) throw new Error(`Desteklenmeyen dosya sürümü (${String(d.version)}). Beklenen: 1.`);
  if (!["subscriptions", "expenses", "incomes", "exams"].some((k) => Array.isArray(d[k]))) {
    throw new Error('Dosyada "subscriptions", "expenses", "incomes" ya da "exams" listesi yok.');
  }
  if (d.exams !== undefined && !Array.isArray(d.exams)) throw new Error('"exams" bir liste olmalı.');
  if (d.incomes !== undefined && !Array.isArray(d.incomes)) throw new Error('"incomes" bir liste olmalı.');

  const warnings: string[] = [];
  const subs = parseSubscriptions(Array.isArray(d.subscriptions) ? d.subscriptions : [], warnings);
  const exps = parseExpenses(Array.isArray(d.expenses) ? d.expenses : [], warnings);
  const incs = parseIncomes(Array.isArray(d.incomes) ? d.incomes : [], warnings);
  const rawExams = parseExams(Array.isArray(d.exams) ? d.exams : [], warnings);
  const today = format(now, "yyyy-MM-dd");

  // ---- Kategoriler: dosyadaki adı uygulamadakiyle eşleştir, yoksa yenisini planla ----
  const existing = await db.expenseCategories.orderBy("order").toArray();
  const byName = new Map(existing.map((c) => [norm(c.name), c]));
  let order = (existing.at(-1)?.order ?? -1) + 1;
  const newCategories: ExpenseCategory[] = [];
  function categoryFor(name: string): ExpenseCategory {
    const key = norm(name);
    const found = byName.get(key) ?? byName.get(ALIASES[key] ?? "");
    if (found) return found;
    const created = { id: newId(), name: name.trim(), emoji: EMOJIS[key] ?? "📦", order: order++ };
    byName.set(key, created);
    newCategories.push(created);
    return created;
  }

  // ---- Harcamalar ----
  // Aynı gün, aynı yer, aynı tutarda iki harcama olabilir (iki kahve): dosyadaki sırasıyla ayırt edilir.
  const seen = new Map<string, number>();
  const candidates: Expense[] = exps.map((e) => {
    const sig = `${e.date}|${norm(e.merchant)}|${e.amount}|${norm(e.category)}`;
    const n = (seen.get(sig) ?? 0) + 1;
    seen.set(sig, n);
    return {
      id: `imp-${hashOf(`${sig}|${n}`).toString(36)}`,
      amount: e.amount,
      categoryId: categoryFor(e.category).id,
      date: e.date,
      note: e.merchant,
      createdAt: parseISO(e.date).getTime() + n,
    };
  });
  const existingExp = new Set((await db.expenses.bulkGet(candidates.map((c) => c.id))).filter(Boolean).map((e) => e!.id));
  const expenses = candidates.filter((c) => !existingExp.has(c.id));

  // ---- Gelirler ----
  // Kategori (ör. "Burs", "Para transferi") gelirlerde ayrı alan olmadığından, kaynaktan farklıysa nota yazılır.
  const seenInc = new Map<string, number>();
  const incCandidates: Income[] = incs.map((e) => {
    const sig = `${e.date}|${norm(e.source)}|${e.amount}|${norm(e.category)}`;
    const n = (seenInc.get(sig) ?? 0) + 1;
    seenInc.set(sig, n);
    return {
      id: `imp-inc-${hashOf(`${sig}|${n}`).toString(36)}`,
      amount: e.amount,
      source: e.source,
      date: e.date,
      note: e.category && norm(e.category) !== norm(e.source) ? e.category : undefined,
      createdAt: parseISO(e.date).getTime() + n,
    };
  });
  const existingInc = new Set((await db.incomes.bulkGet(incCandidates.map((c) => c.id))).filter(Boolean).map((e) => e!.id));
  const incomes = incCandidates.filter((c) => !existingInc.has(c.id));

  // ---- Abonelikler → sabit giderler ----
  // Dosya tarihinin ayındaki ödeme zaten harcamalarda (ekstrede) var; otomatik ekleme bir sonraki aydan başlar.
  const exportedAt = isDate(d.exportedAt) ? parseISO(d.exportedAt) : now;
  const lastMonth = monthKey(exportedAt > now ? now : exportedAt);
  const subCategory = subs.length ? categoryFor(SUBSCRIPTION_CATEGORY) : null;
  const subCandidates: RecurringItem[] = subs.map((s, i) => {
    if (s.billingDay === null) warnings.push(`"${s.name}" için ödeme günü yok, ayın 1'i yapıldı (sonra düzenleyebilirsin).`);
    return {
      id: `imp-sub-${hashOf(norm(s.name)).toString(36)}`,
      kind: "expense",
      title: s.name,
      amount: s.amount,
      categoryId: subCategory!.id,
      day: s.billingDay ?? 1,
      lastMonth,
      active: true,
      createdAt: now.getTime() + i,
    };
  });
  // Dosyada aynı adla iki abonelik varsa ilkini al
  const uniqueSubs = [...new Map(subCandidates.map((s) => [s.id, s])).values()];
  if (uniqueSubs.length < subCandidates.length) warnings.push("Aynı adlı abonelikler tek kayıt olarak eklendi.");
  const existingRec = new Set((await db.recurring.bulkGet(uniqueSubs.map((s) => s.id))).filter(Boolean).map((r) => r!.id));
  const recurring = uniqueSubs.filter((s) => !existingRec.has(s.id));

  // Kullanılmayan yeni kategorileri ekleme (ör. tüm harcamalar zaten varsa)
  const used = new Set([...expenses.map((e) => e.categoryId), ...recurring.map((r) => r.categoryId)]);
  const dates = [...exps, ...incs].map((e) => e.date).sort();

  // ---- Sınavlar ----
  const upcoming = rawExams.filter((e) => e.date >= today);
  const courses = await db.courses.toArray();
  const courseByCode = new Map(courses.map((c) => [codeKey(c.code), c]));
  const existingAssessments = await db.assessments.toArray();
  const examCandidates: Assessment[] = [];
  let skippedExamCount = 0;
  const eventCandidates: CalendarEvent[] = [];
  upcoming.forEach((e, i) => {
    const id = `imp-exam-${hashOf(`${norm(e.title)}|${e.date}`).toString(36)}`;
    const notes = [e.location && `Salon: ${e.location}`, e.time ? null : "Saat belli değil", e.note].filter(Boolean).join(" · ") || undefined;
    const m = e.title.match(COURSE_CODE_RE);
    const course = m ? courseByCode.get(codeKey(m[1] + m[2])) : undefined;
    if (course) {
      const rest = e.title.slice(m![0].length).replace(/^[\s:·\-–]+/, "").trim();
      const type: Assessment["type"] = /quiz/i.test(e.title) ? "quiz" : "sinav";
      // Uygulamada aynı ders + gün + türde kayıt varsa (elle girilmiş olabilir) ekleme
      const dup = existingAssessments.some((a) => a.id === id || (a.courseId === course.id && a.dueDate === e.date && a.type === type));
      if (!dup)
        examCandidates.push({
          id,
          courseId: course.id,
          type,
          title: rest ? rest[0].toLocaleUpperCase("tr-TR") + rest.slice(1) : type === "quiz" ? "Quiz" : "Sınav",
          dueDate: e.date,
          dueTime: e.time ?? undefined,
          priority: type === "sinav" ? "yuksek" : "orta",
          done: false,
          notes,
          createdAt: now.getTime() + i,
        });
      else skippedExamCount++;
    } else {
      eventCandidates.push({ id, title: e.title, date: e.date, time: e.time ?? undefined, note: notes, createdAt: now.getTime() + i });
    }
  });
  const exams = examCandidates;
  const haveEvents = new Set((await db.events.bulkGet(eventCandidates.map((e) => e.id))).filter(Boolean).map((e) => e!.id));
  const examEvents = eventCandidates.filter((e) => !haveEvents.has(e.id));
  if (examEvents.length) warnings.push(`${examEvents.length} sınavın dersi bulunamadı, takvime etkinlik olarak eklenecek.`);
  const removePastExamIds = rawExams.length ? await pastExamIds(today) : [];

  return {
    expenses,
    incomes,
    recurring,
    exams,
    examEvents,
    skippedExams: skippedExamCount + eventCandidates.length - examEvents.length,
    pastExamsInFile: rawExams.length - upcoming.length,
    totalExams: rawExams.length,
    removePastExamIds,
    newCategories: newCategories.filter((c) => used.has(c.id)),
    skippedExpenses: candidates.length - expenses.length,
    skippedSubscriptions: uniqueSubs.length - recurring.length,
    skippedIncomes: incCandidates.length - incomes.length,
    totalExpenses: candidates.length,
    totalSubscriptions: uniqueSubs.length,
    totalIncomes: incCandidates.length,
    expenseSum: money(expenses.reduce((s, e) => s + e.amount, 0)),
    incomeSum: money(incomes.reduce((s, e) => s + e.amount, 0)),
    dateRange: dates.length ? [dates[0], dates[dates.length - 1]] : null,
    recurringFrom: format(addMonths(parseISO(`${lastMonth}-01`), 1), "yyyy-MM"),
    warnings,
  };
}

/** Planı veritabanına yazar (tek işlem: ya hepsi ya hiçbiri) */
export async function applyImport(plan: ImportPlan) {
  await db.transaction("rw", [db.expenses, db.incomes, db.expenseCategories, db.recurring, db.assessments, db.events], async () => {
    if (plan.newCategories.length) await db.expenseCategories.bulkAdd(plan.newCategories);
    // Arada başka sekmede eklenmiş olabilir: var olanları atla
    const haveExp = new Set((await db.expenses.bulkGet(plan.expenses.map((e) => e.id))).filter(Boolean).map((e) => e!.id));
    await db.expenses.bulkAdd(plan.expenses.filter((e) => !haveExp.has(e.id)));
    const haveInc = new Set((await db.incomes.bulkGet(plan.incomes.map((e) => e.id))).filter(Boolean).map((e) => e!.id));
    await db.incomes.bulkAdd(plan.incomes.filter((e) => !haveInc.has(e.id)));
    const haveRec = new Set((await db.recurring.bulkGet(plan.recurring.map((r) => r.id))).filter(Boolean).map((r) => r!.id));
    await db.recurring.bulkAdd(plan.recurring.filter((r) => !haveRec.has(r.id)));
    const haveExam = new Set((await db.assessments.bulkGet(plan.exams.map((e) => e.id))).filter(Boolean).map((e) => e!.id));
    await db.assessments.bulkAdd(plan.exams.filter((e) => !haveExam.has(e.id)));
    const haveEv = new Set((await db.events.bulkGet(plan.examEvents.map((e) => e.id))).filter(Boolean).map((e) => e!.id));
    await db.events.bulkAdd(plan.examEvents.filter((e) => !haveEv.has(e.id)));
    if (plan.removePastExamIds.length) await db.assessments.bulkDelete(plan.removePastExamIds);
  });
}

// ---- Doğrulama ----
function parseSubscriptions(list: unknown[], warnings: string[]): RawSubscription[] {
  const out: RawSubscription[] = [];
  list.forEach((raw, i) => {
    const s = (raw ?? {}) as Record<string, unknown>;
    const label = typeof s.name === "string" && s.name.trim() ? `"${s.name.trim()}"` : `${i + 1}. abonelik`;
    if (typeof s.name !== "string" || !s.name.trim()) return warnings.push(`${label}: adı yok, atlandı.`);
    if (typeof s.amount !== "number" || !(s.amount > 0)) return warnings.push(`${label}: tutar geçersiz, atlandı.`);
    if (s.currency !== undefined && s.currency !== "TRY") return warnings.push(`${label}: para birimi ${String(s.currency)}, sadece TRY destekleniyor; atlandı.`);
    if (s.period !== undefined && s.period !== "monthly") return warnings.push(`${label}: dönem "${String(s.period)}", sadece aylık destekleniyor; atlandı.`);
    const day = s.billingDay;
    const validDay = typeof day === "number" && Number.isInteger(day) && day >= 1 && day <= 31;
    if (day != null && !validDay) warnings.push(`${label}: ödeme günü (${String(day)}) geçersiz, yok sayıldı.`);
    out.push({
      name: s.name.trim(),
      amount: money(s.amount),
      billingDay: validDay ? (day as number) : null,
    });
  });
  return out;
}

function parseExpenses(list: unknown[], warnings: string[]): RawExpense[] {
  const out: RawExpense[] = [];
  let bad = 0;
  let foreign = 0;
  for (const raw of list) {
    const e = (raw ?? {}) as Record<string, unknown>;
    if (e.currency !== undefined && e.currency !== "TRY") {
      foreign++;
      continue;
    }
    if (!isDate(e.date) || typeof e.amount !== "number" || !(e.amount > 0)) {
      bad++;
      continue;
    }
    out.push({
      date: e.date,
      merchant: typeof e.merchant === "string" && e.merchant.trim() ? e.merchant.trim() : "Harcama",
      category: typeof e.category === "string" && e.category.trim() ? e.category.trim() : "Diğer",
      amount: money(e.amount),
    });
  }
  if (bad) warnings.push(`${bad} harcamanın tarihi ya da tutarı geçersizdi, atlandı.`);
  if (foreign) warnings.push(`${foreign} harcama TRY dışında, atlandı.`);
  return out;
}

function parseIncomes(list: unknown[], warnings: string[]): RawIncome[] {
  const out: RawIncome[] = [];
  let bad = 0;
  let foreign = 0;
  for (const raw of list) {
    const e = (raw ?? {}) as Record<string, unknown>;
    if (e.currency !== undefined && e.currency !== "TRY") {
      foreign++;
      continue;
    }
    if (!isDate(e.date) || typeof e.amount !== "number" || !(e.amount > 0)) {
      bad++;
      continue;
    }
    const category = typeof e.category === "string" ? e.category.trim() : "";
    const source = typeof e.source === "string" && e.source.trim() ? e.source.trim() : category || "Gelir";
    out.push({ date: e.date, source, category, amount: money(e.amount) });
  }
  if (bad) warnings.push(`${bad} gelirin tarihi ya da tutarı geçersizdi, atlandı.`);
  if (foreign) warnings.push(`${foreign} gelir TRY dışında, atlandı.`);
  return out;
}

function parseExams(list: unknown[], warnings: string[]): RawExam[] {
  const out: RawExam[] = [];
  let bad = 0;
  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  for (const raw of list) {
    const e = (raw ?? {}) as Record<string, unknown>;
    const title = str(e.title);
    if (!title || !isDate(e.date)) {
      bad++;
      continue;
    }
    const time = str(e.time);
    const validTime = time && /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : null;
    if (time && !validTime) warnings.push(`"${title}": saat (${time}) geçersiz, saatsiz eklendi.`);
    out.push({ title, date: e.date, time: validTime, location: str(e.location), note: str(e.note) });
  }
  if (bad) warnings.push(`${bad} sınavın başlığı ya da tarihi geçersizdi, atlandı.`);
  return out;
}
