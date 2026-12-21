"use client";
// Çalışma kaydı ekleme / düzenleme: tarih, süre, aşama, ne yaptın
import { useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/Form";
import { todayISO } from "@/lib/dates";
import type { CodingSession } from "@/types";
import { CODING_PLAN } from "../plan";
import { addCodingSession, deleteCodingSession, updateCodingSession } from "../api";

const SELECTED = "border border-ink-900 bg-brand-600 text-white";
const IDLE = "glass-soft text-ink-800 hover:bg-white/60";
const QUICK_MINUTES = [30, 45, 60, 90];

export function SessionFormModal({
  initial,
  defaultStageId,
  onClose,
}: {
  initial?: CodingSession;
  defaultStageId: string;
  onClose: () => void;
}) {
  const [minutes, setMinutes] = useState(initial ? String(initial.minutes) : "45");
  const [date, setDate] = useState(initial?.date ?? todayISO());
  const [stageId, setStageId] = useState(initial?.stageId ?? defaultStageId);
  const [note, setNote] = useState(initial?.note ?? "");
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const value = Number(minutes);
    if (!Number.isInteger(value) || value <= 0 || value > 1440) return setError("Süreyi dakika olarak yaz (ör. 45).");
    const data = { minutes: value, date, stageId: stageId || undefined, note: note.trim() || undefined };
    if (initial) await updateCodingSession(initial.id, data);
    else await addCodingSession(data);
    onClose();
  }

  async function handleDelete() {
    if (!initial || !confirm("Bu çalışma kaydı silinsin mi?")) return;
    await deleteCodingSession(initial.id);
    onClose();
  }

  return (
    <Modal open onClose={onClose} title={initial ? "Çalışmayı düzenle" : "Çalışma ekle"}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Süre (dakika)" group>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_MINUTES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMinutes(String(m));
                  setError("");
                }}
                className={`h-9 rounded-lg px-3 text-sm transition-colors ${minutes === String(m) ? SELECTED : IDLE}`}
              >
                {m} dk
              </button>
            ))}
          </div>
          <Input
            value={minutes}
            onChange={(e) => {
              setMinutes(e.target.value);
              setError("");
            }}
            inputMode="numeric"
            aria-label="Süre (dakika)"
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Tarih">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </Field>
          <Field label="Aşama">
            <Select value={stageId} onChange={(e) => setStageId(e.target.value)}>
              {CODING_PLAN.map((s, i) => (
                <option key={s.id} value={s.id}>
                  {i}. {s.title}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Ne yaptın? (isteğe bağlı)">
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="ör. döngüleri bitirdim, while'a takıldım" />
        </Field>

        {error && <p className="text-sm text-rose-700">{error}</p>}
        <div className="flex gap-2 pt-2">
          {initial && (
            <Button variant="danger" onClick={handleDelete} aria-label="Sil">
              <Trash2 size={16} />
            </Button>
          )}
          <Button type="submit" className="flex-1">
            Kaydet
          </Button>
        </div>
      </form>
    </Modal>
  );
}
