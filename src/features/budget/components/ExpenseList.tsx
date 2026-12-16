"use client";
// Hareketler (harcamalar + gelirler), güne göre gruplu (yeniden eskiye). Dokununca düzenlenir.
// Sabit kayıttan otomatik eklenenlerde küçük bir "tekrar" simgesi var.
import { parseISO } from "date-fns";
import { Repeat } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { formatLong } from "@/lib/dates";
import { formatTL } from "@/lib/money";
import type { Expense, ExpenseCategory, ID, Income, ISODate } from "@/types";

type Row = { type: "expense"; item: Expense } | { type: "income"; item: Income };

export function ExpenseList({
  expenses,
  incomes = [],
  categories,
  title,
  onEdit,
  onEditIncome,
}: {
  expenses: Expense[];
  incomes?: Income[];
  categories: Map<ID, ExpenseCategory>;
  title: string;
  onEdit: (e: Expense) => void;
  onEditIncome?: (i: Income) => void;
}) {
  const rows: Row[] = [
    ...expenses.map((item) => ({ type: "expense" as const, item })),
    ...incomes.map((item) => ({ type: "income" as const, item })),
  ].sort((a, b) => b.item.date.localeCompare(a.item.date) || b.item.createdAt - a.item.createdAt);

  const groups = new Map<ISODate, Row[]>();
  for (const r of rows) groups.set(r.item.date, [...(groups.get(r.item.date) ?? []), r]);

  return (
    <Card title={title}>
      {rows.length === 0 ? (
        <p className="py-4 text-center text-sm text-ink-500">Henüz kayıt yok.</p>
      ) : (
        <div className="space-y-4">
          {[...groups.entries()].map(([date, list]) => {
            const spent = list.reduce((s, r) => s + (r.type === "expense" ? r.item.amount : 0), 0);
            return (
              <section key={date}>
                <header className="mb-1 flex items-baseline justify-between text-xs text-ink-500">
                  <span className="capitalize">{formatLong(parseISO(date))}</span>
                  {spent > 0 && <span className="tabular-nums">{formatTL(Math.round(spent * 100) / 100)}</span>}
                </header>
                <ul className="divide-y divide-ink-900/15">
                  {list.map((r) => (
                    <li key={`${r.type}-${r.item.id}`}>{r.type === "expense" ? expenseRow(r.item) : incomeRow(r.item)}</li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </Card>
  );

  function expenseRow(e: Expense) {
    const c = categories.get(e.categoryId);
    return (
      <button type="button" onClick={() => onEdit(e)} className="flex w-full items-center gap-3 py-2.5 text-left">
        <span className="glass-soft flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base">{c?.emoji ?? "•"}</span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 truncate">
            {e.note || c?.name || "?"}
            {e.recurringId && <Repeat size={12} className="shrink-0 text-ink-400" aria-label="Sabit gider" />}
          </span>
          {e.note && <span className="block text-xs text-ink-500">{c?.name}</span>}
        </span>
        <span className="font-medium tabular-nums">{formatTL(e.amount)}</span>
      </button>
    );
  }

  function incomeRow(i: Income) {
    return (
      <button type="button" onClick={() => onEditIncome?.(i)} className="flex w-full items-center gap-3 py-2.5 text-left">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-800/30 bg-emerald-600/10 text-base">
          💰
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 truncate">
            {i.note || i.source}
            {i.recurringId && <Repeat size={12} className="shrink-0 text-ink-400" aria-label="Sabit gelir" />}
          </span>
          <span className="block text-xs text-ink-500">Gelir{i.note ? ` · ${i.source}` : ""}</span>
        </span>
        <span className="font-medium tabular-nums text-emerald-800">+{formatTL(i.amount)}</span>
      </button>
    );
  }
}
