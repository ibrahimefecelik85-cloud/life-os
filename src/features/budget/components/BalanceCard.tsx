"use client";
// Ayın gelir − gider dengesi ve toplam bakiye (kayıtların başından seçili ayın sonuna kadar)
import { isSameMonth } from "date-fns";
import { Card } from "@/components/ui/Card";
import { formatTL, formatTLCompact } from "@/lib/money";

export function BalanceCard({
  income,
  expense,
  balance,
  month,
  now,
}: {
  income: number;
  expense: number;
  balance: number;
  month: Date;
  now: Date;
}) {
  const net = Math.round((income - expense) * 100) / 100;
  const isCurrent = isSameMonth(month, now);

  return (
    <Card title="Gelir ve bakiye">
      <dl className="grid grid-cols-3 gap-2 text-center text-[15px]">
        <div className="glass-soft rounded-2xl px-2 py-2.5">
          <dt className="text-xs text-ink-500">Gelir</dt>
          <dd className="mt-0.5 whitespace-nowrap font-semibold tabular-nums">{formatTLCompact(income)}</dd>
        </div>
        <div className="glass-soft rounded-2xl px-2 py-2.5">
          <dt className="text-xs text-ink-500">Gider</dt>
          <dd className="mt-0.5 whitespace-nowrap font-semibold tabular-nums">{formatTLCompact(expense)}</dd>
        </div>
        <div className="glass-soft rounded-2xl px-2 py-2.5">
          <dt className="text-xs text-ink-500">{isCurrent ? "Bu ay net" : "Ay net"}</dt>
          {/* İşaret (+/−) + renk: sadece renge güvenmiyoruz */}
          <dd className={`mt-0.5 whitespace-nowrap font-semibold tabular-nums ${net < 0 ? "text-rose-700" : "text-emerald-800"}`}>
            {net > 0 ? "+" : ""}
            {formatTLCompact(net)}
          </dd>
        </div>
      </dl>
      <p className="mt-3 flex items-baseline justify-between border-t border-ink-900/15 pt-3 text-sm">
        <span className="text-ink-600">{isCurrent ? "Toplam bakiye (bugüne kadar)" : "Ay sonundaki bakiye"}</span>
        <span className={`text-lg font-semibold tabular-nums ${balance < 0 ? "text-rose-700" : "text-ink-900"}`}>{formatTL(balance)}</span>
      </p>
      {income === 0 && <p className="mt-1 text-xs text-ink-500">Harçlık, burs gibi gelirlerini eklersen ne kadar kaldığını burada görürsün.</p>}
    </Card>
  );
}
