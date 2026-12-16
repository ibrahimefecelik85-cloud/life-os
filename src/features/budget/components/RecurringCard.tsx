"use client";
// Sabit gider/gelirler: her biri için ayın günü, tutar ve bu ayki durumu (eklendi / X gün sonra).
// Dokununca düzenlenir.
import { Plus, Repeat } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { formatTL } from "@/lib/money";
import type { ExpenseCategory, ID, RecurringItem } from "@/types";
import { dayInMonth, monthKey } from "../api";

export function RecurringCard({
  items,
  categories,
  now,
  onAdd,
  onEdit,
}: {
  items: RecurringItem[];
  categories: Map<ID, ExpenseCategory>;
  now: Date;
  onAdd: () => void;
  onEdit: (item: RecurringItem) => void;
}) {
  const active = items.filter((i) => i.active);
  const monthlyExpense = active.filter((i) => i.kind === "expense").reduce((s, i) => s + i.amount, 0);
  const monthlyIncome = active.filter((i) => i.kind === "income").reduce((s, i) => s + i.amount, 0);
  const current = monthKey(now);

  function status(r: RecurringItem) {
    if (!r.active) return "Durduruldu";
    if (r.lastMonth >= current) return "Bu ay eklendi ✓";
    const left = dayInMonth(r.day, now) - now.getDate();
    return left === 0 ? "Bugün eklenecek" : `${left} gün sonra`;
  }

  return (
    <Card
      title="Sabit gider ve gelirler"
      icon={<Repeat size={16} />}
      action={
        <button type="button" onClick={onAdd} className="inline-flex items-center gap-1 text-xs font-medium text-brand-700">
          <Plus size={14} /> Ekle
        </button>
      }
    >
      {items.length === 0 ? (
        <p className="py-3 text-center text-sm text-ink-500">
          Abonelik, kira, fatura ya da burs gibi her ay tekrar edenleri ekle; günü gelince kendiliğinden girilsin.
        </p>
      ) : (
        <>
          <ul className="divide-y divide-ink-900/15">
            {items.map((r) => {
              const c = r.categoryId ? categories.get(r.categoryId) : undefined;
              const isIncome = r.kind === "income";
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => onEdit(r)}
                    className={`flex w-full items-center gap-3 py-2.5 text-left ${r.active ? "" : "opacity-50"}`}
                  >
                    <span className="glass-soft flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-xl leading-none">
                      <span className="text-sm font-semibold tabular-nums">{r.day}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{r.title}</span>
                      <span className="block text-xs text-ink-500">
                        {isIncome ? "Gelir" : `${c?.emoji ?? ""} ${c?.name ?? "?"}`} · {status(r)}
                      </span>
                    </span>
                    <span className={`font-medium tabular-nums ${isIncome ? "text-emerald-800" : ""}`}>
                      {isIncome ? "+" : ""}
                      {formatTL(r.amount)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 flex flex-wrap gap-x-4 border-t border-ink-900/15 pt-2 text-xs text-ink-500">
            <span>Aylık sabit gider {formatTL(monthlyExpense)}</span>
            {monthlyIncome > 0 && <span>Aylık sabit gelir {formatTL(monthlyIncome)}</span>}
          </p>
        </>
      )}
    </Card>
  );
}
