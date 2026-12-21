"use client";
// Bir aşamanın konuları (tiklenebilir), mini projesi (durum + not) ve kaynakları
import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { CheckCircle } from "@/components/ui/misc";
import { Textarea } from "@/components/ui/Form";
import type { CodingProgress, CodingProjectStatus } from "@/types";
import type { CodingStage } from "../plan";
import { NEXT_STATUS, setProjectNote, setProjectStatus, setTopicDone } from "../api";
import { projectStatus } from "../hooks";

const STATUS_LABEL: Record<CodingProjectStatus, string> = {
  yapilacak: "Başlamadı",
  devam: "Devam ediyor",
  bitti: "Bitti",
};

const STATUS_STYLE: Record<CodingProjectStatus, string> = {
  yapilacak: "glass-soft text-ink-700",
  devam: "bg-amber-500/20 text-amber-800",
  bitti: "bg-brand-600 text-white",
};

export function StageDetail({ stage, progress }: { stage: CodingStage; progress: Map<string, CodingProgress> }) {
  const status = projectStatus(progress, stage.project.id);
  const savedNote = progress.get(stage.project.id)?.note ?? "";

  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-600">{stage.goal}</p>

      <ul className="space-y-2">
        {stage.topics.map((t) => {
          const done = !!progress.get(t.id)?.done;
          return (
            <li key={t.id} className="flex items-center gap-3">
              <CheckCircle checked={done} onToggle={() => setTopicDone(t.id, !done)} label={t.title} />
              <span className={`text-sm ${done ? "text-ink-400 line-through" : "text-ink-900"}`}>{t.title}</span>
            </li>
          );
        })}
      </ul>

      <div className="glass-soft rounded-2xl p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-medium text-ink-500">Mini proje</p>
            <p className="font-medium">{stage.project.title}</p>
            <p className="text-sm text-ink-600">{stage.project.detail}</p>
          </div>
          <button
            type="button"
            onClick={() => setProjectStatus(stage.project.id, NEXT_STATUS[status])}
            className={`h-8 shrink-0 rounded-lg px-2.5 text-xs font-medium transition-colors ${STATUS_STYLE[status]}`}
            aria-label={`Proje durumu: ${STATUS_LABEL[status]}. Değiştirmek için dokun.`}
          >
            {STATUS_LABEL[status]}
          </button>
        </div>
        {/* key: not başka cihazdan değişirse kutu yeni değerle baştan açılır */}
        <ProjectNote key={savedNote} projectId={stage.project.id} title={stage.project.title} saved={savedNote} />
      </div>

      <div className="flex flex-wrap gap-x-3 gap-y-1">
        {stage.resources.map((r) => (
          <a
            key={r.url}
            href={r.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-brand-600 hover:underline"
          >
            {r.label} <ExternalLink size={12} />
          </a>
        ))}
      </div>
    </div>
  );
}

function ProjectNote({ projectId, title, saved }: { projectId: string; title: string; saved: string }) {
  const [note, setNote] = useState(saved);
  return (
    <Textarea
      value={note}
      onChange={(e) => setNote(e.target.value)}
      onBlur={() => note.trim() !== saved && setProjectNote(projectId, note)}
      placeholder="Proje notu: kod nerede, neye takıldın, sırada ne var"
      aria-label={`${title} notu`}
      className="mt-2 !min-h-16 text-sm"
    />
  );
}
