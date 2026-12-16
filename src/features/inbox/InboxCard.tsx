"use client";
// Gelen kutusu (Bugün ekranında): POST /api/inbox ile gönderilen içe aktarma paketleri burada bekler.
// Her paket için dosyadan içe aktarmadaki önizlemenin aynısı gösterilir; "Onayla" ile eklenir
// (aynı tekrar-ekleme korumasıyla), "Reddet" ile atılır. Onaylanmadan verilere hiçbir şey yazılmaz.
// Kutu sadece bulut senkronu bu cihazda bağlıysa okunabilir; boşsa kart görünmez.
import { useCallback, useEffect, useState } from "react";
import { format } from "date-fns";
import { tr } from "date-fns/locale";
import { AlertTriangle, Check, ChevronDown, ChevronUp, Inbox, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { formatTL } from "@/lib/money";
import { applyImport, planImport, type ImportPlan } from "@/features/budget/import";
import { ImportDoneMessage, ImportPlanSummary, planHasChanges } from "@/features/budget/components/ImportPlanSummary";
import type { InboxPayload } from "@/lib/inbox/schema";
import { fetchInbox, removeInboxItem, type InboxItem } from "./client";

const POLL_MS = 60_000;

export function InboxCard({ now, className }: { now: Date; className?: string }) {
  const [items, setItems] = useState<InboxItem[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setItems(await fetchInbox());
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gelen kutusu okunamadı.");
    }
  }, []);

  useEffect(() => {
    // İlk yükleme bir sonraki adımda (efekt içinde doğrudan state değiştirmemek için)
    const first = setTimeout(load, 0);
    const timer = setInterval(load, POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  if (!items?.length && !error) return null;

  return (
    <Card title={`Gelen kutusu${items?.length ? ` (${items.length})` : ""}`} icon={<Inbox size={16} />} className={className}>
      {error && <p className="text-sm text-rose-700">{error}</p>}
      <p className="mb-3 text-xs text-ink-500">
        Dışarıdan gönderilen içe aktarmalar. Gönderen doğrulanamaz: beklemediğin bir şeyse reddet. Onaylamadan hiçbir şey eklenmez.
      </p>
      <div className="space-y-3">
        {items?.map((item) => (
          <InboxEntry key={item.id} item={item} now={now} onDone={load} />
        ))}
      </div>
    </Card>
  );
}

function InboxEntry({ item, now, onDone }: { item: InboxItem; now: Date; onDone: () => void }) {
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [applied, setApplied] = useState<ImportPlan | null>(null);
  const [open, setOpen] = useState(false);
  const text = JSON.stringify(item.payload);
  const today = format(now, "yyyy-MM-dd");

  useEffect(() => {
    let alive = true;
    planImport(text, now)
      .then((p) => alive && setPlan(p))
      .catch((e) => alive && setError(e instanceof Error ? e.message : "Önizleme hazırlanamadı."));
    return () => {
      alive = false;
    };
    // Gün değişince yeniden hesapla (geçmiş sınavlar vb.)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, today]);

  async function approve() {
    setBusy(true);
    setError("");
    try {
      // Onay anındaki verilere göre yeniden planla (bu arada başka cihazda eklenmiş olabilir)
      const fresh = await planImport(text, new Date());
      await applyImport(fresh);
      await removeInboxItem(item.id);
      setApplied(fresh);
      setTimeout(onDone, 2500);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Eklenemedi.");
    } finally {
      setBusy(false);
    }
  }

  async function reject() {
    setBusy(true);
    setError("");
    try {
      await removeInboxItem(item.id);
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Kaldırılamadı.");
      setBusy(false);
    }
  }

  const hasChanges = plan ? planHasChanges(plan) : false;

  return (
    <section className="rounded-2xl border border-ink-900/20 p-3">
      <header className="mb-2 flex items-baseline justify-between gap-2 text-xs text-ink-500">
        <span className="min-w-0 break-words">
          {item.payload.label ? (
            <>
              <span className="font-medium text-ink-800">“{item.payload.label}”</span> <span className="whitespace-nowrap">(doğrulanmamış)</span>
            </>
          ) : (
            "Açıklamasız gönderim"
          )}
        </span>
        <span className="shrink-0 tabular-nums">{format(item.receivedAt, "d MMM HH:mm", { locale: tr })}</span>
      </header>

      {applied ? (
        <ImportDoneMessage plan={applied} />
      ) : (
        <>
          {plan && <ImportPlanSummary plan={plan} />}
          {!plan && !error && <p className="text-sm text-ink-500">Önizleme hazırlanıyor…</p>}

          <button
            type="button"
            onClick={() => setOpen(!open)}
            className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand-700"
            aria-expanded={open}
          >
            {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />} Gelen kayıtları {open ? "gizle" : "göster"}
          </button>
          {open && <RawEntries payload={item.payload} />}

          {error && (
            <p className="mt-2 flex items-start gap-1.5 text-sm text-rose-700">
              <AlertTriangle size={15} className="mt-0.5 shrink-0" /> {error}
            </p>
          )}

          <div className="mt-3 flex gap-2">
            <Button variant="secondary" onClick={reject} disabled={busy}>
              <X size={16} /> {plan && !hasChanges ? "Kaldır" : "Reddet"}
            </Button>
            <Button className="flex-1" onClick={approve} disabled={busy || !plan || !hasChanges}>
              <Check size={16} /> {plan && !hasChanges ? "Hepsi zaten ekli" : "Onayla ve ekle"}
            </Button>
          </div>
        </>
      )}
    </section>
  );
}

/** Paketin ham içeriği: ne geldiğini satır satır görmek için (her türden en fazla 30) */
function RawEntries({ payload }: { payload: InboxPayload }) {
  const MAX = 30;
  const rows: { key: string; left: string; right: string }[] = [
    ...(payload.subscriptions ?? []).map((s, i) => ({
      key: `s${i}`,
      left: `🔁 ${s.name}${s.billingDay ? ` · her ayın ${s.billingDay}'i` : ""}`,
      right: formatTL(s.amount),
    })),
    ...(payload.expenses ?? []).map((e, i) => ({ key: `e${i}`, left: `${e.date} · ${e.merchant} · ${e.category}`, right: formatTL(e.amount) })),
    ...(payload.incomes ?? []).map((e, i) => ({ key: `i${i}`, left: `${e.date} · ${e.source} · ${e.category}`, right: `+${formatTL(e.amount)}` })),
    ...(payload.exams ?? []).map((e, i) => ({
      key: `x${i}`,
      left: `📝 ${e.date}${e.time ? ` ${e.time}` : ""} · ${e.title}${e.location ? ` · ${e.location}` : ""}`,
      right: "",
    })),
  ];
  const groups = ["s", "e", "i", "x"].map((g) => rows.filter((r) => r.key.startsWith(g)));
  const shown = groups.flatMap((g) => g.slice(0, MAX));
  const hidden = rows.length - shown.length;
  return (
    <ul className="mt-2 max-h-64 space-y-0.5 overflow-y-auto text-xs">
      {shown.map((r) => (
        <li key={r.key} className="flex justify-between gap-3">
          <span className="min-w-0 truncate text-ink-700">{r.left}</span>
          <span className="shrink-0 tabular-nums">{r.right}</span>
        </li>
      ))}
      {hidden > 0 && <li className="text-ink-500">… ve {hidden} kayıt daha</li>}
    </ul>
  );
}
