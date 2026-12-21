"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { addDays, endOfISOWeek, startOfISOWeek } from "date-fns";
import { db } from "@/lib/db";
import { toISODate } from "@/lib/dates";
import type { CodingProgress, CodingProjectStatus, CodingSession, ISODate } from "@/types";
import { CODING_PLAN, type CodingStage } from "./plan";
import { DEFAULT_WEEKLY_TARGET, WEEKLY_TARGET_KEY } from "./api";

/** id → ilerleme kaydı */
export function useCodingProgress(): Map<string, CodingProgress> | undefined {
  return useLiveQuery(async () => {
    const rows = await db.codingProgress.toArray();
    return new Map(rows.map((r) => [r.id, r]));
  });
}

/** Tüm çalışma kayıtları, yeniden eskiye */
export function useCodingSessions(): CodingSession[] | undefined {
  return useLiveQuery(async () => {
    const list = await db.codingSessions.toArray();
    return list.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  });
}

export function useWeeklyTarget(): number | undefined {
  return useLiveQuery(async () => {
    const row = await db.settings.get(WEEKLY_TARGET_KEY);
    return typeof row?.value === "number" && row.value > 0 ? row.value : DEFAULT_WEEKLY_TARGET;
  });
}

export const projectStatus = (progress: Map<string, CodingProgress>, projectId: string): CodingProjectStatus =>
  progress.get(projectId)?.status ?? "yapilacak";

/** Bir aşamada kaç konu yapıldı, proje bitti mi */
export function stageProgress(stage: CodingStage, progress: Map<string, CodingProgress>) {
  const done = stage.topics.filter((t) => progress.get(t.id)?.done).length;
  const projectDone = projectStatus(progress, stage.project.id) === "bitti";
  // Proje de bir adım sayılır
  const total = stage.topics.length + 1;
  const count = done + (projectDone ? 1 : 0);
  return { done, total: stage.topics.length, projectDone, pct: Math.round((count / total) * 100), complete: count === total };
}

/** Şu anki aşama: bitmemiş ilk aşama (hepsi bittiyse son aşama) */
export function currentStage(progress: Map<string, CodingProgress>): CodingStage {
  return CODING_PLAN.find((s) => !stageProgress(s, progress).complete) ?? CODING_PLAN[CODING_PLAN.length - 1];
}

/** Bu haftanın (Pzt–Paz) toplam dakikası */
export function weekMinutes(sessions: CodingSession[], now: Date): number {
  const from = toISODate(startOfISOWeek(now));
  const to = toISODate(endOfISOWeek(now));
  return sessions.filter((s) => s.date >= from && s.date <= to).reduce((sum, s) => sum + s.minutes, 0);
}

/**
 * Seri: art arda kaç gün çalıştın.
 * Bugün henüz çalışmadıysan seri bozulmuş sayılmaz, dünden geriye sayılır.
 */
export function codingStreak(sessions: CodingSession[], now: Date): number {
  const days = new Set<ISODate>(sessions.filter((s) => s.minutes > 0).map((s) => s.date));
  let d = now;
  if (!days.has(toISODate(d))) d = addDays(d, -1);
  let streak = 0;
  while (days.has(toISODate(d)) && streak < 3650) {
    streak++;
    d = addDays(d, -1);
  }
  return streak;
}

export function totalMinutes(sessions: CodingSession[]): number {
  return sessions.reduce((sum, s) => sum + s.minutes, 0);
}

/** "1 sa 30 dk", "45 dk" */
export function formatMinutes(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m} dk`;
  return m === 0 ? `${h} sa` : `${h} sa ${m} dk`;
}
