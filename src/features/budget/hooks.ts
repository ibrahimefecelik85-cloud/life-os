"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useMemo } from "react";
import { addMonths, differenceInCalendarMonths, endOfMonth, format, parseISO, startOfMonth, subMonths } from "date-fns";
import { db } from "@/lib/db";
import type { Expense, ExpenseCategory, ID, Income, RecurringItem } from "@/types";
import { applyRecurring, getMonthlyLimit } from "./api";

export function useExpenseCategories(): ExpenseCategory[] | undefined {
  return useLiveQuery(() => db.expenseCategories.orderBy("order").toArray());
}

export function useCategoryMap(): Map<ID, ExpenseCategory> {
  const cats = useExpenseCategories();
  return useMemo(() => new Map((cats ?? []).map((c) => [c.id, c])), [cats]);
}

/** Verilen ayın harcamaları (yeniden eskiye) */
export function useMonthExpenses(month: Date): Expense[] | undefined {
  const from = format(startOfMonth(month), "yyyy-MM-dd");
  const to = format(endOfMonth(month), "yyyy-MM-dd");
  return useLiveQuery(async () => {
    const list = await db.expenses.where("date").between(from, to, true, true).toArray();
    return list.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  }, [from, to]);
}

/** Aylık limit: undefined = yükleniyor, null = limit yok */
export function useMonthlyLimit(): number | null | undefined {
  return useLiveQuery(getMonthlyLimit);
}

/** Kategori bazında toplamlar, büyükten küçüğe */
export function totalsByCategory(expenses: Expense[]): { categoryId: ID; total: number }[] {
  const map = new Map<ID, number>();
  for (const e of expenses) map.set(e.categoryId, (map.get(e.categoryId) ?? 0) + e.amount);
  return [...map.entries()].map(([categoryId, total]) => ({ categoryId, total })).sort((a, b) => b.total - a.total);
}

export const sumAmounts = (expenses: { amount: number }[]) => Math.round(expenses.reduce((s, e) => s + e.amount, 0) * 100) / 100;

/** Verilen ayın gelirleri (yeniden eskiye) */
export function useMonthIncomes(month: Date): Income[] | undefined {
  const from = format(startOfMonth(month), "yyyy-MM-dd");
  const to = format(endOfMonth(month), "yyyy-MM-dd");
  return useLiveQuery(async () => {
    const list = await db.incomes.where("date").between(from, to, true, true).toArray();
    return list.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  }, [from, to]);
}

/** Sabit gider/gelirler: önce aktifler, ayın gününe göre */
export function useRecurring(): RecurringItem[] | undefined {
  return useLiveQuery(async () => {
    const list = await db.recurring.toArray();
    return list.sort((a, b) => Number(b.active) - Number(a.active) || a.day - b.day || a.createdAt - b.createdAt);
  });
}

/** Sayfa açılınca (ve her gün değişiminde) günü gelmiş sabit kayıtları ekler */
export function useApplyRecurring(now: Date) {
  const day = format(now, "yyyy-MM-dd");
  useEffect(() => {
    applyRecurring(parseISO(day)).catch(() => {
      /* bir sonraki açılışta tekrar denenir */
    });
  }, [day]);
}

/** Verilen tarihe kadar (dahil) tüm gelirler − tüm harcamalar */
export function useBalanceUntil(until: Date): number | undefined {
  const to = format(until, "yyyy-MM-dd");
  return useLiveQuery(async () => {
    const [inc, exp] = await Promise.all([
      db.incomes.where("date").belowOrEqual(to).toArray(),
      db.expenses.where("date").belowOrEqual(to).toArray(),
    ]);
    return Math.round((sumAmounts(inc) - sumAmounts(exp)) * 100) / 100;
  }, [to]);
}

export interface MonthTotals {
  month: Date;
  expense: number;
  income: number;
}

/** `month` dahil son `count` ayın gider/gelir toplamları (eskiden yeniye) */
export function useMonthlyHistory(month: Date, count = 6): MonthTotals[] | undefined {
  const first = startOfMonth(subMonths(month, count - 1));
  const from = format(first, "yyyy-MM-dd");
  const to = format(endOfMonth(month), "yyyy-MM-dd");
  return useLiveQuery(async () => {
    const [exp, inc] = await Promise.all([
      db.expenses.where("date").between(from, to, true, true).toArray(),
      db.incomes.where("date").between(from, to, true, true).toArray(),
    ]);
    const rows = Array.from({ length: count }, (_, i) => ({ month: addMonths(first, i), expense: 0, income: 0 }));
    const idx = (date: string) => differenceInCalendarMonths(parseISO(date), first);
    for (const e of exp) rows[idx(e.date)].expense += e.amount;
    for (const e of inc) rows[idx(e.date)].income += e.amount;
    return rows.map((r) => ({ ...r, expense: Math.round(r.expense * 100) / 100, income: Math.round(r.income * 100) / 100 }));
  }, [from, to, count]);
}
