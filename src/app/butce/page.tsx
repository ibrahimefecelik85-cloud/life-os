"use client";
// Bütçe: aylık özet, gelir/bakiye, kategori dağılımı, aylar arası karşılaştırma, günlük grafik,
// sabit gider/gelirler ve hareket listesi
import { useMemo, useState } from "react";
import { addMonths, differenceInCalendarMonths, endOfMonth, format, isSameMonth, startOfMonth, subMonths } from "date-fns";
import { tr } from "date-fns/locale";
import { ChevronLeft, ChevronRight, FileUp, Plus, Tags } from "lucide-react";
import { ImportModal } from "@/features/budget/components/ImportModal";
import { BalanceCard } from "@/features/budget/components/BalanceCard";
import { IncomeFormModal } from "@/features/budget/components/IncomeFormModal";
import { MonthCompare } from "@/features/budget/components/MonthCompare";
import { RecurringCard } from "@/features/budget/components/RecurringCard";
import { RecurringFormModal } from "@/features/budget/components/RecurringFormModal";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button, IconButton } from "@/components/ui/Button";
import { useNow } from "@/hooks/useNow";
import { BudgetSummary } from "@/features/budget/components/BudgetSummary";
import { CategoryBars } from "@/features/budget/components/CategoryBars";
import { CategoriesModal } from "@/features/budget/components/CategoriesModal";
import { DailyChart } from "@/features/budget/components/DailyChart";
import { ExpenseFormModal } from "@/features/budget/components/ExpenseFormModal";
import { ExpenseList } from "@/features/budget/components/ExpenseList";
import { LimitModal } from "@/features/budget/components/LimitModal";
import {
  sumAmounts,
  totalsByCategory,
  useApplyRecurring,
  useBalanceUntil,
  useCategoryMap,
  useMonthExpenses,
  useMonthIncomes,
  useMonthlyHistory,
  useMonthlyLimit,
  useRecurring,
} from "@/features/budget/hooks";
import type { Expense, ID, Income, RecurringItem } from "@/types";

type Dialog =
  | { kind: "expense"; item?: Expense }
  | { kind: "income"; item?: Income }
  | { kind: "recurring"; item?: RecurringItem }
  | { kind: "limit" }
  | { kind: "categories" }
  | { kind: "import" }
  | null;

export default function ButcePage() {
  const now = useNow();
  return now ? <Budget now={now} /> : <PageHeader title="Bütçe" />;
}

function Budget({ now }: { now: Date }) {
  const [offset, setOffset] = useState(0);
  const [filter, setFilter] = useState<ID | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);

  const month = useMemo(() => startOfMonth(addMonths(now, offset)), [now, offset]);
  const isCurrent = isSameMonth(month, now);
  useApplyRecurring(now);
  const expenses = useMonthExpenses(month);
  const prevExpenses = useMonthExpenses(subMonths(month, 1));
  const incomes = useMonthIncomes(month);
  const history = useMonthlyHistory(month);
  const balance = useBalanceUntil(isCurrent ? now : endOfMonth(month));
  const recurring = useRecurring();
  const limit = useMonthlyLimit();
  const categories = useCategoryMap();

  const list = expenses ?? [];
  const total = sumAmounts(list);
  const totals = useMemo(() => totalsByCategory(expenses ?? []), [expenses]);
  const filtered = filter ? list.filter((e) => e.categoryId === filter) : list;
  const filterName = filter ? categories.get(filter)?.name : null;
  const incomeList = incomes ?? [];
  const incomeTotal = sumAmounts(incomeList);

  function goTo(n: number) {
    setOffset(n);
    setFilter(null);
  }

  const close = () => setDialog(null);

  return (
    <>
      <PageHeader
        title="Bütçe"
        action={
          <div className="flex gap-1.5">
            <Button size="sm" variant="secondary" onClick={() => setDialog({ kind: "import" })} aria-label="JSON içe aktar">
              <FileUp size={14} /> İçe aktar
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setDialog({ kind: "categories" })}>
              <Tags size={14} /> Kategoriler
            </Button>
          </div>
        }
      />

      <div className="space-y-4">
        {/* Ay seçici */}
        <div className="flex items-center justify-between">
          <IconButton onClick={() => goTo(offset - 1)} aria-label="Önceki ay">
            <ChevronLeft size={20} />
          </IconButton>
          <div className="text-center">
            <p className="text-lg font-semibold capitalize">{format(month, "MMMM yyyy", { locale: tr })}</p>
            {offset !== 0 && (
              <button type="button" onClick={() => goTo(0)} className="text-xs font-medium text-brand-600">
                Bu aya dön
              </button>
            )}
          </div>
          <IconButton onClick={() => goTo(offset + 1)} aria-label="Sonraki ay">
            <ChevronRight size={20} />
          </IconButton>
        </div>

        {expenses !== undefined && limit !== undefined && (
          <>
            <BudgetSummary total={total} limit={limit} month={month} now={now} onEditLimit={() => setDialog({ kind: "limit" })} />

            <div className="grid grid-cols-[1fr_auto] gap-2">
              <Button onClick={() => setDialog({ kind: "expense" })}>
                <Plus size={18} /> Harcama ekle
              </Button>
              <Button variant="secondary" onClick={() => setDialog({ kind: "income" })}>
                <Plus size={18} /> Gelir
              </Button>
            </div>

            {balance !== undefined && (
              <BalanceCard income={incomeTotal} expense={total} balance={balance} month={month} now={now} />
            )}
            <CategoryBars totals={totals} grandTotal={total} categories={categories} selected={filter} onSelect={setFilter} />
            {history && prevExpenses && (
              <MonthCompare
                history={history}
                expenses={list}
                prevExpenses={prevExpenses}
                categories={categories}
                month={month}
                now={now}
                onPickMonth={(m) => goTo(differenceInCalendarMonths(m, startOfMonth(now)))}
              />
            )}
            <DailyChart expenses={list} month={month} now={now} />
            {recurring && (
              <RecurringCard
                items={recurring}
                categories={categories}
                now={now}
                onAdd={() => setDialog({ kind: "recurring" })}
                onEdit={(item) => setDialog({ kind: "recurring", item })}
              />
            )}
            <ExpenseList
              expenses={filtered}
              incomes={filter ? [] : incomeList}
              categories={categories}
              title={filterName ? `Harcamalar · ${filterName}` : "Hareketler"}
              onEdit={(item) => setDialog({ kind: "expense", item })}
              onEditIncome={(item) => setDialog({ kind: "income", item })}
            />
          </>
        )}
      </div>

      {dialog?.kind === "expense" && <ExpenseFormModal initial={dialog.item} defaultCategoryId={filter ?? undefined} onClose={close} />}
      {dialog?.kind === "income" && <IncomeFormModal initial={dialog.item} onClose={close} />}
      {dialog?.kind === "recurring" && <RecurringFormModal initial={dialog.item} now={now} onClose={close} />}
      {dialog?.kind === "limit" && <LimitModal current={limit ?? null} onClose={close} />}
      {dialog?.kind === "categories" && <CategoriesModal onClose={close} />}
      {dialog?.kind === "import" && <ImportModal now={now} onClose={close} />}
    </>
  );
}
