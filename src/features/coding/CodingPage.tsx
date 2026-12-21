"use client";
// Kodlama: Python öğrenme planı (7 aşama → Jarvis v1.0), haftalık süre, seri, projeler ve çalışma kayıtları
import { useMemo, useState } from "react";
import { ChevronDown, Clock, Flame, Plus, Target } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { EmptyState, Tabs } from "@/components/ui/misc";
import { useNow } from "@/hooks/useNow";
import { formatShort } from "@/lib/dates";
import type { CodingSession } from "@/types";
import { CODING_PLAN, TOTAL_WEEKS, stageById } from "./plan";
import {
  codingStreak,
  currentStage,
  formatMinutes,
  stageProgress,
  totalMinutes,
  useCodingProgress,
  useCodingSessions,
  useWeeklyTarget,
  weekMinutes,
} from "./hooks";
import { StageDetail } from "./components/StageDetail";
import { SessionFormModal } from "./components/SessionFormModal";
import { TargetModal } from "./components/TargetModal";

type Tab = "plan" | "kayitlar";

function ProgressBar({ pct }: { pct: number }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-ink-900/10">
      <div
        className={`h-full rounded-full transition-all ${pct >= 100 ? "bg-brand-700" : "bg-brand-500"}`}
        style={{ width: `${Math.min(pct, 100)}%` }}
      />
    </div>
  );
}

export function CodingPage() {
  const now = useNow();
  const progress = useCodingProgress();
  const sessions = useCodingSessions();
  const target = useWeeklyTarget();
  const [tab, setTab] = useState<Tab>("plan");
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ item?: CodingSession } | null>(null);
  const [editingTarget, setEditingTarget] = useState(false);

  const current = useMemo(() => (progress ? currentStage(progress) : CODING_PLAN[0]), [progress]);
  const week = now && sessions ? weekMinutes(sessions, now) : 0;
  const streak = now && sessions ? codingStreak(sessions, now) : 0;
  const total = sessions ? totalMinutes(sessions) : 0;
  const weekPct = target ? Math.round((week / target) * 100) : 0;

  // Genel ilerleme: tüm konular + projeler
  const overall = useMemo(() => {
    if (!progress) return 0;
    const steps = CODING_PLAN.reduce((s, st) => s + st.topics.length + 1, 0);
    const done = CODING_PLAN.reduce((s, st) => {
      const p = stageProgress(st, progress);
      return s + p.done + (p.projectDone ? 1 : 0);
    }, 0);
    return Math.round((done / steps) * 100);
  }, [progress]);

  const currentIndex = CODING_PLAN.indexOf(current);

  return (
    <>
      <PageHeader
        title="Kodlama"
        subtitle={`Python → Jarvis v1.0 · ~${TOTAL_WEEKS} hafta`}
        action={
          <Button size="sm" onClick={() => setEditing({})}>
            <Plus size={16} /> Çalışma
          </Button>
        }
      />

      {/* Bu hafta: süre, hedef, seri */}
      <Card
        title="Bu hafta"
        icon={<Clock size={16} />}
        action={
          target !== undefined && (
            <button type="button" onClick={() => setEditingTarget(true)} className="inline-flex items-center gap-1 text-xs text-brand-600">
              <Target size={12} /> Hedef {formatMinutes(target)}
            </button>
          )
        }
        className="mb-4"
      >
        <div className="mb-2 flex items-end justify-between gap-2">
          <p className="text-2xl font-semibold tabular-nums">{formatMinutes(week)}</p>
          <p className="flex items-center gap-1 text-sm text-ink-600">
            <Flame size={16} className={streak > 0 ? "text-orange-500" : "text-ink-400"} />
            {streak > 0 ? `${streak} gün seri` : "Seri yok"}
          </p>
        </div>
        <ProgressBar pct={weekPct} />
        <p className="mt-2 text-xs text-ink-500">
          {weekPct >= 100 ? "Haftalık hedef tamam 💪" : `Hedefin %${weekPct}'i`} · Toplam {formatMinutes(total)} · Plan %{overall}
        </p>
      </Card>

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "plan", label: "Plan" },
          { value: "kayitlar", label: "Kayıtlar" },
        ]}
      />

      {tab === "plan" && progress && (
        <div className="space-y-3">
          {/* Şu anki aşama açık gelir */}
          <Card title={`Şu an · Aşama ${currentIndex}: ${current.title}`} className="ring-1 ring-brand-500/40">
            <StageDetail stage={current} progress={progress} />
          </Card>

          <ul className="space-y-2">
            {CODING_PLAN.map((s, i) => {
              if (s.id === current.id) return null;
              const p = stageProgress(s, progress);
              const isOpen = open === s.id;
              return (
                <li key={s.id} className="glass rounded-2xl p-3">
                  <button
                    type="button"
                    onClick={() => setOpen(isOpen ? null : s.id)}
                    className="flex w-full items-center gap-3 text-left"
                    aria-expanded={isOpen}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                        p.complete ? "bg-brand-600 text-white" : "glass-soft text-ink-700"
                      }`}
                    >
                      {i}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{s.title}</span>
                      <span className="block text-xs text-ink-500">
                        {s.weeks} hafta · {p.done}/{p.total} konu · {s.project.title}
                        {p.projectDone ? " ✓" : ""}
                      </span>
                    </span>
                    <ChevronDown size={18} className={`text-ink-500 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                  <div className="mt-2">
                    <ProgressBar pct={p.pct} />
                  </div>
                  {isOpen && (
                    <div className="mt-3">
                      <StageDetail stage={s} progress={progress} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {tab === "kayitlar" && sessions && (
        <Card>
          {sessions.length === 0 ? (
            <EmptyState
              text="Henüz çalışma kaydı yok. Her oturumdan sonra süreyi ve ne yaptığını ekle."
              action={
                <Button size="sm" onClick={() => setEditing({})}>
                  <Plus size={16} /> İlk kaydı ekle
                </Button>
              }
            />
          ) : (
            <ul className="divide-y divide-ink-900/15">
              {sessions.map((s) => (
                <li key={s.id}>
                  <button type="button" onClick={() => setEditing({ item: s })} className="w-full py-2.5 text-left">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-medium">{formatShort(s.date)}</span>
                      <span className="text-sm tabular-nums text-ink-700">{formatMinutes(s.minutes)}</span>
                    </div>
                    <p className="text-xs text-ink-500">{stageById(s.stageId)?.title ?? "Aşama yok"}</p>
                    {s.note && <p className="mt-0.5 text-sm text-ink-700">{s.note}</p>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {editing && <SessionFormModal initial={editing.item} defaultStageId={current.id} onClose={() => setEditing(null)} />}
      {editingTarget && target !== undefined && <TargetModal current={target} onClose={() => setEditingTarget(false)} />}
    </>
  );
}
