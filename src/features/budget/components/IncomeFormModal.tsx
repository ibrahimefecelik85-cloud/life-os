"use client";
// Gelir ekleme / düzenleme: tutar, kaynak (harçlık, burs...), tarih, not
import { useState, type FormEvent } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Form";
import { db } from "@/lib/db";
import { todayISO } from "@/lib/dates";
import { parseAmount } from "@/lib/money";
import type { Income } from "@/types";
import { addIncome, deleteIncome, updateIncome } from "../api";

const SELECTED = "border border-ink-900 bg-brand-600 text-white";
const IDLE = "glass-soft text-ink-800 hover:bg-white/60";
const DEFAULT_SOURCES = ["Harçlık", "Burs", "Maaş", "Hediye"];

export function IncomeFormModal({ initial, onClose }: { initial?: Income; onClose: () => void }) {
  // Hızlı seçim: varsayılanlar + daha önce kullanılan kaynaklar
  const used = useLiveQuery(async () => [...new Set((await db.incomes.toArray()).map((i) => i.source))], []);
  const sources = [...new Set([...DEFAULT_SOURCES, ...(used ?? [])])];

  const [amount, setAmount] = useState(initial ? String(initial.amount).replace(".", ",") : "");
  const [source, setSource] = useState(initial?.source ?? "Harçlık");
  const [date, setDate] = useState(initial?.date ?? todayISO());
  const [note, setNote] = useState(initial?.note ?? "");
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const value = parseAmount(amount);
    if (value === null) return setError("Geçerli bir tutar yaz (ör. 2000 veya 150,50).");
    if (!source.trim()) return setError("Gelirin kaynağını yaz (ör. Harçlık).");
    const data = { amount: value, source: source.trim(), date, note: note.trim() || undefined };
    if (initial) await updateIncome(initial.id, data);
    else await addIncome(data);
    onClose();
  }

  async function handleDelete() {
    if (!initial || !confirm("Bu gelir silinsin mi?")) return;
    await deleteIncome(initial.id);
    onClose();
  }

  return (
    <Modal open onClose={onClose} title={initial ? "Geliri düzenle" : "Gelir ekle"}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Tutar (₺)">
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-2xl font-semibold text-ink-400">₺</span>
            <Input
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setError("");
              }}
              inputMode="decimal"
              placeholder="0"
              autoFocus={!initial}
              className="!h-14 pl-9 text-2xl font-semibold tabular-nums"
            />
          </div>
        </Field>

        <Field label="Kaynak" group>
          <div className="flex flex-wrap gap-1.5">
            {sources.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSource(s)}
                className={`h-9 rounded-lg px-3 text-sm transition-colors ${source === s ? SELECTED : IDLE}`}
              >
                {s}
              </button>
            ))}
          </div>
          <Input value={source} onChange={(e) => setSource(e.target.value)} placeholder="ya da kendin yaz" aria-label="Kaynak" />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Tarih">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </Field>
          <Field label="Not (isteğe bağlı)">
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="ör. Aralık harçlığı" />
          </Field>
        </div>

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
