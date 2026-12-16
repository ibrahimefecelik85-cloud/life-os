"use client";
// İçe aktarma önizlemesi: ne eklenecek, ne atlanacak, uyarılar. Dosyadan içe aktarmada ve gelen kutusunda ortak.
import { format, parseISO } from "date-fns";
import { tr } from "date-fns/locale";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { formatTL } from "@/lib/money";
import type { ImportPlan } from "../import";

const day = (iso: string) => format(parseISO(iso), "d MMMM", { locale: tr });

export function ImportPlanSummary({ plan }: { plan: ImportPlan }) {
  const recurringFrom = format(parseISO(`${plan.recurringFrom}-01`), "MMMM yyyy", { locale: tr });
  return (
    <div className="glass-soft space-y-2 rounded-2xl p-3 text-sm">
      {plan.totalExpenses > 0 && (
        <p>
          <b>{plan.expenses.length}</b> yeni harcama
          {plan.expenses.length > 0 && <> · {formatTL(plan.expenseSum)}</>}
          {plan.dateRange && (
            <span className="text-ink-500">
              {" "}
              ({day(plan.dateRange[0])} – {day(plan.dateRange[1])})
            </span>
          )}
          {plan.skippedExpenses > 0 && <span className="block text-xs text-ink-500">{plan.skippedExpenses} harcama zaten var, atlanacak</span>}
        </p>
      )}
      {plan.totalIncomes > 0 && (
        <p>
          <b>{plan.incomes.length}</b> yeni gelir
          {plan.incomes.length > 0 && <> · {formatTL(plan.incomeSum)}</>}
          {plan.skippedIncomes > 0 && <span className="block text-xs text-ink-500">{plan.skippedIncomes} gelir zaten var, atlanacak</span>}
        </p>
      )}
      {plan.totalSubscriptions > 0 && (
        <p>
          <b>{plan.recurring.length}</b> yeni abonelik (sabit gider)
          {plan.recurring.length > 0 && (
            <span className="block text-xs text-ink-500">
              Bu ayki ödemeleri ekstrede olduğu için otomatik ekleme {recurringFrom} ayından başlar
            </span>
          )}
          {plan.skippedSubscriptions > 0 && (
            <span className="block text-xs text-ink-500">{plan.skippedSubscriptions} abonelik zaten var, atlanacak</span>
          )}
        </p>
      )}
      {plan.totalExams > 0 && (
        <p>
          <b>{plan.exams.length + plan.examEvents.length}</b> yeni sınav/quiz
          {plan.skippedExams > 0 && <span className="block text-xs text-ink-500">{plan.skippedExams} sınav zaten var, atlanacak</span>}
          {plan.pastExamsInFile > 0 && (
            <span className="block text-xs text-ink-500">{plan.pastExamsInFile} sınavın tarihi geçmiş, eklenmeyecek</span>
          )}
          {plan.removePastExamIds.length > 0 && (
            <span className="block text-xs text-ink-500">Uygulamadaki tarihi geçmiş {plan.removePastExamIds.length} sınav/quiz silinecek</span>
          )}
        </p>
      )}
      {plan.newCategories.length > 0 && (
        <p>
          Yeni kategoriler: {plan.newCategories.map((c) => `${c.emoji} ${c.name}`).join(", ")}
        </p>
      )}
      {plan.warnings.length > 0 && (
        <ul className="space-y-0.5 border-t border-ink-900/15 pt-2 text-xs text-amber-800">
          {plan.warnings.map((w) => (
            <li key={w} className="flex gap-1">
              <AlertTriangle size={12} className="mt-0.5 shrink-0" /> {w}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Uygulandıktan sonra: ne eklendi */
export function ImportDoneMessage({ plan }: { plan: ImportPlan }) {
  return (
    <p className="flex items-start gap-1.5 text-sm text-emerald-800">
      <CheckCircle2 size={15} className="mt-0.5 shrink-0" />
      {[
        plan.expenses.length && `${plan.expenses.length} harcama`,
        plan.incomes.length && `${plan.incomes.length} gelir`,
        plan.recurring.length && `${plan.recurring.length} abonelik`,
        plan.exams.length + plan.examEvents.length && `${plan.exams.length + plan.examEvents.length} sınav/quiz`,
      ]
        .filter(Boolean)
        .join(", ") || "Hiçbir kayıt"}{" "}
      eklendi.
      {plan.removePastExamIds.length > 0 && ` Geçmiş ${plan.removePastExamIds.length} sınav/quiz silindi.`}
    </p>
  );
}

/** Planda eklenecek ya da silinecek bir şey var mı */
export const planHasChanges = (plan: ImportPlan) =>
  plan.expenses.length + plan.incomes.length + plan.recurring.length + plan.exams.length + plan.examEvents.length + plan.removePastExamIds.length > 0;
