"use client";
// JSON içe aktarma: dosya seç → ne ekleneceğini gör → onayla.
// Dosya sadece bu cihazda okunur; hiçbir yere yüklenmez (senkron açıksa eklenen kayıtlar diğer cihaza da gider).
import { useRef, useState } from "react";
import { format, parseISO } from "date-fns";
import { tr } from "date-fns/locale";
import { AlertTriangle, CheckCircle2, FileJson } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { formatTL } from "@/lib/money";
import { applyImport, planImport, type ImportPlan } from "../import";

const day = (iso: string) => format(parseISO(iso), "d MMMM", { locale: tr });

export function ImportModal({ now, onClose }: { now: Date; onClose: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function handleFile(file?: File) {
    if (!file) return;
    setFileName(file.name);
    setPlan(null);
    setError("");
    setDone(false);
    try {
      setPlan(await planImport(await file.text(), now));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Dosya okunamadı.");
    } finally {
      if (fileRef.current) fileRef.current.value = ""; // aynı dosya tekrar seçilebilsin
    }
  }

  async function handleApply() {
    if (!plan) return;
    setBusy(true);
    try {
      await applyImport(plan);
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "İçe aktarılamadı.");
    } finally {
      setBusy(false);
    }
  }

  const nothingNew =
    plan &&
    plan.expenses.length + plan.incomes.length + plan.recurring.length + plan.exams.length + plan.examEvents.length === 0 &&
    plan.removePastExamIds.length === 0;
  const recurringFrom = plan ? format(parseISO(`${plan.recurringFrom}-01`), "MMMM yyyy", { locale: tr }) : "";

  return (
    <Modal open onClose={onClose} title="JSON içe aktar">
      <div className="space-y-4">
        <p className="text-sm text-ink-600">
          Abonelikler <b>sabit giderlere</b>, harcamalar <b>harcamalara</b>, gelirler <b>gelirlere</b>, sınavlar <b>Dersler → Teslimler</b>&apos;e eklenir. Aynı dosyayı tekrar yüklersen daha önce eklenenler atlanır.
        </p>

        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => handleFile(e.target.files?.[0])} />
        <Button variant="secondary" className="w-full" onClick={() => fileRef.current?.click()}>
          <FileJson size={16} /> {fileName ? "Başka dosya seç" : "Dosya seç"}
        </Button>
        {fileName && <p className="-mt-2 truncate text-center text-xs text-ink-500">{fileName}</p>}

        {error && (
          <p className="flex items-start gap-1.5 text-sm text-rose-700">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" /> {error}
          </p>
        )}

        {plan && !done && (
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
        )}

        {done && plan && (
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
        )}

        <div className="flex gap-2 pt-1">
          {done ? (
            <Button className="flex-1" onClick={onClose}>
              Tamam
            </Button>
          ) : (
            <Button className="flex-1" disabled={!plan || !!nothingNew || busy} onClick={handleApply}>
              {nothingNew ? "Eklenecek yeni kayıt yok" : "İçe aktar"}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
