"use client";
// Aylar arası karşılaştırma:
//   1) Son 6 ayın harcama sütunları (tek seri, tek renk). Üstüne gelince/dokununca o ayın gider-gelir-net'i yazar,
//      sütuna tıklayınca sayfa o aya geçer.
//   2) Geçen aya göre: toplam ve kategori bazında artış/azalış. İçinde bulunulan ayda adil olsun diye
//      geçen ayın AYNI dönemiyle (1'inden bugünün gününe kadar) karşılaştırılır.
import { useState } from "react";
import { format, isSameMonth, subMonths } from "date-fns";
import { tr } from "date-fns/locale";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { formatTL, formatTLShort } from "@/lib/money";
import type { Expense, ExpenseCategory, ID } from "@/types";
import { sumAmounts, totalsByCategory, type MonthTotals } from "../hooks";

export function MonthCompare({
  history,
  expenses,
  prevExpenses,
  categories,
  month,
  now,
  onPickMonth,
}: {
  history: MonthTotals[];
  expenses: Expense[];
  prevExpenses: Expense[];
  categories: Map<ID, ExpenseCategory>;
  month: Date;
  now: Date;
  onPickMonth: (m: Date) => void;
}) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(...history.map((h) => h.expense), 0);
  const selectedIdx = history.findIndex((h) => isSameMonth(h.month, month));
  const shown = history[active ?? selectedIdx];

  // ---- Geçen aya göre ----
  const isCurrent = isSameMonth(month, now);
  const cutoff = isCurrent ? now.getDate() : 31;
  const prev = prevExpenses.filter((e) => Number(e.date.slice(8, 10)) <= cutoff);
  const total = sumAmounts(expenses);
  const prevTotal = sumAmounts(prev);
  const prevName = format(subMonths(month, 1), "MMMM", { locale: tr });

  const prevMap = new Map(totalsByCategory(prev).map((t) => [t.categoryId, t.total]));
  const curMap = new Map(totalsByCategory(expenses).map((t) => [t.categoryId, t.total]));
  const ids = [...new Set([...curMap.keys(), ...prevMap.keys()])];
  const rows = ids
    .map((id) => ({ id, cur: curMap.get(id) ?? 0, prev: prevMap.get(id) ?? 0 }))
    .sort((a, b) => Math.abs(b.cur - b.prev) - Math.abs(a.cur - a.prev))
    .slice(0, 6);

  return (
    <Card title="Aylar arası karşılaştırma">
      {/* Bilgi satırı: üzerine gelinen ay, yoksa seçili ay */}
      <p className="mb-3 min-h-10 text-sm text-ink-700" aria-live="polite">
        {shown && (
          <>
            <span className="font-medium capitalize">{format(shown.month, "MMMM yyyy", { locale: tr })}</span>
            <span className="block text-xs text-ink-500">
              Gider {formatTL(shown.expense)}
              {shown.income > 0 && (
                <>
                  {" "}
                  · Gelir {formatTL(shown.income)} · Net {shown.income - shown.expense > 0 ? "+" : ""}
                  {formatTL(Math.round((shown.income - shown.expense) * 100) / 100)}
                </>
              )}
            </span>
          </>
        )}
      </p>

      <div className="relative">
        {max > 0 && (
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center gap-2">
            <span className="h-px flex-1 border-t border-dashed border-ink-900/15" />
            <span className="text-[10px] tabular-nums text-ink-500">{formatTLShort(max)}</span>
          </div>
        )}
        <div className="flex h-28 items-end gap-2 border-b border-ink-900/30 pt-4" onMouseLeave={() => setActive(null)}>
          {history.map((h, i) => {
            const isSel = i === selectedIdx;
            const dim = (active ?? selectedIdx) !== i;
            return (
              <button
                key={h.month.toISOString()}
                type="button"
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onClick={() => {
                  setActive(null); // ay değişince sütunlar kayar; vurgu yanlış aya geçmesin
                  onPickMonth(h.month);
                }}
                aria-label={`${format(h.month, "MMMM yyyy", { locale: tr })}: gider ${formatTL(h.expense)}`}
                aria-current={isSel ? "date" : undefined}
                className="flex h-full flex-1 items-end justify-center"
              >
                {h.expense > 0 && (
                  <span
                    className={`block w-full max-w-10 rounded-t-[4px] bg-chart transition-opacity ${dim ? "opacity-45" : ""}`}
                    style={{ height: `${Math.max(3, (h.expense / max) * 100)}%` }}
                  />
                )}
              </button>
            );
          })}
        </div>
        <div className="mt-1 flex gap-2 text-[11px] text-ink-500">
          {history.map((h, i) => (
            <span key={h.month.toISOString()} className={`flex-1 text-center capitalize ${i === selectedIdx ? "font-semibold text-brand-700" : ""}`}>
              {format(h.month, "MMM", { locale: tr })}
            </span>
          ))}
        </div>
      </div>

      {/* Geçen aya göre */}
      <div className="mt-4 border-t border-ink-900/15 pt-3">
        <p className="text-sm">
          <span className="text-ink-600">
            {isCurrent ? `${prevName} ayının ilk ${cutoff} gününe göre` : `${prevName} ayına göre`}:{" "}
          </span>
          <Delta cur={total} prev={prevTotal} />
        </p>
        {rows.length > 0 && (
          <ul className="mt-2 space-y-1">
            {rows.map(({ id, cur, prev }) => {
              const c = categories.get(id);
              return (
                <li key={id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-baseline gap-3 text-sm">
                  <span className="truncate text-ink-800">
                    {c?.emoji} {c?.name ?? "?"}
                  </span>
                  <span className="text-xs tabular-nums text-ink-500">
                    {formatTLShort(prev)} → {formatTLShort(cur)}
                  </span>
                  <span className="w-24 text-right">
                    <Delta cur={cur} prev={prev} compact />
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Card>
  );
}

/** Artış/azalış: ok + işaret + yazı. Harcamada artış kötü (kırmızı), azalış iyi (yeşil). */
function Delta({ cur, prev, compact }: { cur: number; prev: number; compact?: boolean }) {
  const diff = Math.round((cur - prev) * 100) / 100;
  if (Math.abs(diff) < 0.01)
    return (
      <span className="inline-flex items-center gap-0.5 text-ink-500">
        <Minus size={13} /> aynı
      </span>
    );
  const up = diff > 0;
  const pct = prev > 0 ? Math.round((Math.abs(diff) / prev) * 100) : null;
  const label = compact
    ? pct !== null
      ? `%${pct}`
      : "yeni"
    : `${formatTL(Math.abs(diff))} ${up ? "fazla" : "az"}${pct !== null ? ` (%${pct})` : ""}`;
  return (
    <span className={`inline-flex items-center gap-0.5 font-medium tabular-nums ${up ? "text-rose-700" : "text-emerald-800"}`}>
      {up ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
      {label}
    </span>
  );
}
