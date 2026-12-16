"use client";
// Sabit gider/gelir ekleme ve düzenleme (abonelik, kira, telefon faturası, burs...)
import { useState, type FormEvent } from "react";
import { Pause, Play, Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { ChoiceGroup, Field, Input } from "@/components/ui/Form";
import { parseAmount } from "@/lib/money";
import type { ID, RecurringItem } from "@/types";
import { addRecurring, dayInMonth, deleteRecurring, setRecurringActive, updateRecurring } from "../api";
import { useExpenseCategories } from "../hooks";

const SELECTED = "border border-ink-900 bg-brand-600 text-white";
const IDLE = "glass-soft text-ink-800 hover:bg-white/60";

export function RecurringFormModal({ initial, now, onClose }: { initial?: RecurringItem; now: Date; onClose: () => void }) {
  const categories = useExpenseCategories();
  const [kind, setKind] = useState<RecurringItem["kind"]>(initial?.kind ?? "expense");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [amount, setAmount] = useState(initial ? String(initial.amount).replace(".", ",") : "");
  const [categoryId, setCategoryId] = useState<ID>(initial?.categoryId ?? "");
  const [day, setDay] = useState(String(initial?.day ?? now.getDate()));
  const [addThisMonth, setAddThisMonth] = useState(true);
  const [error, setError] = useState("");

  const selectedCat = categoryId || categories?.[0]?.id || "";
  const dayNum = Number(day);
  const validDay = Number.isInteger(dayNum) && dayNum >= 1 && dayNum <= 31;
  // Yeni kayıtta günü bu ay geldiyse sor: bu ayınki de eklensin mi?
  const dueThisMonth = !initial && validDay && dayInMonth(dayNum, now) <= now.getDate();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const value = parseAmount(amount);
    if (!title.trim()) return setError(kind === "expense" ? "Bir ad yaz (ör. Spotify)." : "Bir ad yaz (ör. Burs).");
    if (value === null) return setError("Geçerli bir tutar yaz.");
    if (!validDay) return setError("Gün 1 ile 31 arasında olmalı.");
    if (kind === "expense" && !selectedCat) return setError("Önce bir kategori eklemelisin.");
    const data = {
      kind,
      title: title.trim(),
      amount: value,
      day: dayNum,
      categoryId: kind === "expense" ? selectedCat : undefined,
    };
    if (initial) await updateRecurring(initial.id, data);
    else await addRecurring(data, now, addThisMonth);
    onClose();
  }

  async function handleDelete() {
    if (!initial || !confirm(`"${initial.title}" silinsin mi? Daha önce eklenenler listede kalır.`)) return;
    await deleteRecurring(initial.id);
    onClose();
  }

  async function handleToggle() {
    if (!initial) return;
    await setRecurringActive(initial, !initial.active, now);
    onClose();
  }

  return (
    <Modal open onClose={onClose} title={initial ? "Sabit kaydı düzenle" : "Sabit gider / gelir ekle"}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-ink-600">Her ay seçtiğin gün kendiliğinden eklenir. Değişiklikler sonraki aylara uygulanır.</p>

        {!initial && (
          <ChoiceGroup
            value={kind}
            onChange={setKind}
            options={[
              { value: "expense", label: "Gider" },
              { value: "income", label: "Gelir" },
            ]}
          />
        )}

        <div className="grid grid-cols-[1fr_7rem] gap-3">
          <Field label="Ad">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={kind === "expense" ? "ör. Spotify, kira" : "ör. Burs, harçlık"}
              autoFocus={!initial}
            />
          </Field>
          <Field label="Ayın kaçında">
            <Input value={day} onChange={(e) => setDay(e.target.value)} inputMode="numeric" placeholder="1–31" />
          </Field>
        </div>

        <Field label="Tutar (₺)">
          <Input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder="0" className="tabular-nums" />
        </Field>

        {kind === "expense" && (
          <Field label="Kategori" group>
            <div className="flex flex-wrap gap-1.5">
              {categories?.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategoryId(c.id)}
                  className={`h-9 rounded-lg px-3 text-sm transition-colors ${selectedCat === c.id ? SELECTED : IDLE}`}
                >
                  {c.emoji} {c.name}
                </button>
              ))}
            </div>
          </Field>
        )}

        {dueThisMonth && (
          <label className="flex items-start gap-2 text-sm text-ink-700">
            <input type="checkbox" checked={addThisMonth} onChange={(e) => setAddThisMonth(e.target.checked)} className="mt-0.5 h-4 w-4 accent-brand-600" />
            <span>Bu ayınkini de şimdi ekle (zaten elle girdiysen işareti kaldır)</span>
          </label>
        )}

        {error && <p className="text-sm text-rose-700">{error}</p>}
        <div className="flex gap-2 pt-2">
          {initial && (
            <>
              <Button variant="danger" onClick={handleDelete} aria-label="Sil">
                <Trash2 size={16} />
              </Button>
              <Button variant="secondary" onClick={handleToggle}>
                {initial.active ? (
                  <>
                    <Pause size={15} /> Durdur
                  </>
                ) : (
                  <>
                    <Play size={15} /> Devam
                  </>
                )}
              </Button>
            </>
          )}
          <Button type="submit" className="flex-1">
            Kaydet
          </Button>
        </div>
      </form>
    </Modal>
  );
}
