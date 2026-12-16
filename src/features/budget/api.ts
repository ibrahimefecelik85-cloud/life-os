// Bütçe modülünün veri işlemleri
import { db } from "@/lib/db";
import { newId } from "@/lib/id";
import { addMonths, format, getDaysInMonth, parseISO, setDate, subMonths } from "date-fns";
import type { Expense, ExpenseCategory, ID, Income, RecurringItem } from "@/types";

// ---- Harcamalar ----
export type ExpenseInput = Omit<Expense, "id" | "createdAt">;

export const addExpense = (data: ExpenseInput) => db.expenses.add({ ...data, id: newId(), createdAt: Date.now() });
export const updateExpense = (id: ID, data: Partial<ExpenseInput>) => db.expenses.update(id, data);
export const deleteExpense = (id: ID) => db.expenses.delete(id);

// ---- Kategoriler ----
export async function addCategory(name: string, emoji: string) {
  const last = await db.expenseCategories.orderBy("order").last();
  return db.expenseCategories.add({ id: newId(), name, emoji, order: (last?.order ?? -1) + 1 });
}

export const updateCategory = (id: ID, data: Partial<Pick<ExpenseCategory, "name" | "emoji">>) =>
  db.expenseCategories.update(id, data);

/** Kategoriyi siler; içindeki harcamalar (ve sabit giderler) başka bir kategoriye taşınır (harcama kaybolmaz) */
export const deleteCategory = (id: ID, moveTo: ID) =>
  db.transaction("rw", db.expenses, db.expenseCategories, db.recurring, async () => {
    await db.expenses.where("categoryId").equals(id).modify({ categoryId: moveTo });
    await db.recurring.filter((r) => r.categoryId === id).modify({ categoryId: moveTo });
    await db.expenseCategories.delete(id);
  });

// ---- Aylık limit (ayarlar tablosunda) ----
const LIMIT_KEY = "budget.monthlyLimit";

export const setMonthlyLimit = (amount: number | null) =>
  amount ? db.settings.put({ key: LIMIT_KEY, value: amount }) : db.settings.delete(LIMIT_KEY);

export async function getMonthlyLimit(): Promise<number | null> {
  const row = await db.settings.get(LIMIT_KEY);
  return typeof row?.value === "number" ? row.value : null;
}

// ---- Gelirler ----
export type IncomeInput = Omit<Income, "id" | "createdAt">;

export const addIncome = (data: IncomeInput) => db.incomes.add({ ...data, id: newId(), createdAt: Date.now() });
export const updateIncome = (id: ID, data: Partial<IncomeInput>) => db.incomes.update(id, data);
export const deleteIncome = (id: ID) => db.incomes.delete(id);

// ---- Sabit (her ay tekrarlayan) gider / gelirler ----
export type RecurringInput = Pick<RecurringItem, "kind" | "title" | "amount" | "categoryId" | "day">;

export const monthKey = (d: Date) => format(d, "yyyy-MM");
const monthStart = (key: string) => parseISO(`${key}-01`);
/** Kısa aylarda (ör. Şubat) 31 → ayın son günü */
export const dayInMonth = (day: number, month: Date) => Math.min(day, getDaysInMonth(month));

/**
 * Yeni sabit kayıt. `addThisMonth`: günü bu ay geçtiyse (ya da bugünse) bu ayınki de hemen eklensin mi?
 * Gün henüz gelmediyse bu ayınki zaten günü gelince eklenir.
 */
export async function addRecurring(data: RecurringInput, now: Date, addThisMonth: boolean) {
  const lastMonth = monthKey(addThisMonth ? subMonths(now, 1) : now);
  await db.recurring.add({ ...data, id: newId(), lastMonth, active: true, createdAt: Date.now() });
  await applyRecurring(now);
}

export const updateRecurring = (id: ID, data: Partial<RecurringInput>) => db.recurring.update(id, data);

/** Durdur / devam ettir. Devam ederken durdurulan aylar geriye dönük eklenmez. */
export async function setRecurringActive(item: RecurringItem, active: boolean, now: Date) {
  if (!active) return db.recurring.update(item.id, { active });
  const prev = monthKey(subMonths(now, 1));
  await db.recurring.update(item.id, { active, lastMonth: item.lastMonth > prev ? item.lastMonth : prev });
  await applyRecurring(now);
}

/** Sabit kaydı siler; daha önce eklenmiş harcama/gelirler yerinde kalır */
export const deleteRecurring = (id: ID) => db.recurring.delete(id);

/**
 * Günü gelmiş sabit kayıtları harcama/gelir olarak ekler (uygulama kapalıyken kaçan aylar dahil).
 * Oluşan kaydın kimliği sabittir ("rec-<id>-<ay>"): iki cihaz aynı anda çalıştırsa da çift kayıt olmaz,
 * kullanıcı silerse de tekrar eklenmez (lastMonth ilerlediği için).
 */
export async function applyRecurring(now: Date) {
  const current = monthKey(now);
  await db.transaction("rw", db.recurring, db.expenses, db.incomes, async () => {
    for (const r of await db.recurring.toArray()) {
      if (!r.active) continue;
      let last = r.lastMonth;
      for (let m = addMonths(monthStart(last), 1); monthKey(m) <= current; m = addMonths(m, 1)) {
        const day = dayInMonth(r.day, m);
        if (monthKey(m) === current && day > now.getDate()) break;
        const date = format(setDate(m, day), "yyyy-MM-dd");
        const id = `rec-${r.id}-${monthKey(m)}`;
        const base = { id, amount: r.amount, date, createdAt: parseISO(date).getTime(), recurringId: r.id };
        if (r.kind === "expense" && r.categoryId) {
          if (!(await db.expenses.get(id))) await db.expenses.add({ ...base, categoryId: r.categoryId, note: r.title });
        } else if (r.kind === "income") {
          if (!(await db.incomes.get(id))) await db.incomes.add({ ...base, source: r.title });
        }
        last = monthKey(m);
      }
      if (last !== r.lastMonth) await db.recurring.update(r.id, { lastMonth: last });
    }
  });
}
