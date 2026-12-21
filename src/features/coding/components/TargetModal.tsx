"use client";
// Haftalık çalışma hedefi (dakika)
import { useState, type FormEvent } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Form";
import { setWeeklyTarget } from "../api";

export function TargetModal({ current, onClose }: { current: number; onClose: () => void }) {
  const [value, setValue] = useState(String(current));
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const n = Number(value);
    if (!Number.isInteger(n) || n <= 0 || n > 10080) return setError("Dakika olarak yaz (ör. 300 = 5 saat).");
    await setWeeklyTarget(n);
    onClose();
  }

  return (
    <Modal open onClose={onClose} title="Haftalık hedef">
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-ink-600">
          Ara tatilde haftada ~360 dk (6 saat), dönem içinde ~200 dk, sınav haftalarında 30 dk yeterli.
        </p>
        <Field label="Hedef (dakika / hafta)">
          <Input value={value} onChange={(e) => setValue(e.target.value)} inputMode="numeric" autoFocus />
        </Field>
        {error && <p className="text-sm text-rose-700">{error}</p>}
        <Button type="submit" className="w-full">
          Kaydet
        </Button>
      </form>
    </Modal>
  );
}
