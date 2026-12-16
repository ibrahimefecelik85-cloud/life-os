"use client";
// JSON içe aktarma: dosya seç → ne ekleneceğini gör → onayla.
// Dosya sadece bu cihazda okunur; hiçbir yere yüklenmez (senkron açıksa eklenen kayıtlar diğer cihaza da gider).
import { useRef, useState } from "react";
import { AlertTriangle, FileJson } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { applyImport, planImport, type ImportPlan } from "../import";
import { ImportDoneMessage, ImportPlanSummary, planHasChanges } from "./ImportPlanSummary";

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

  const nothingNew = plan && !planHasChanges(plan);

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

        {plan && !done && <ImportPlanSummary plan={plan} />}

        {done && plan && <ImportDoneMessage plan={plan} />}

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
