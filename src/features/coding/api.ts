// Kodlama modülünün veri işlemleri
import { db } from "@/lib/db";
import { newId } from "@/lib/id";
import type { CodingProjectStatus, CodingSession, ID } from "@/types";

/** Bir konuyu yapıldı / yapılmadı yap */
export async function setTopicDone(topicId: string, done: boolean) {
  const prev = await db.codingProgress.get(topicId);
  if (!done && !prev?.note) return db.codingProgress.delete(topicId);
  return db.codingProgress.put({ ...prev, id: topicId, done, updatedAt: Date.now() });
}

/** Projenin durumunu değiştir: yapılacak → devam → bitti */
export async function setProjectStatus(projectId: string, status: CodingProjectStatus) {
  const prev = await db.codingProgress.get(projectId);
  return db.codingProgress.put({ ...prev, id: projectId, status, updatedAt: Date.now() });
}

/** Projeye not yaz (ör. kodun nerede, neye takıldın) */
export async function setProjectNote(projectId: string, note: string) {
  const prev = await db.codingProgress.get(projectId);
  const clean = note.trim();
  return db.codingProgress.put({ ...prev, id: projectId, note: clean || undefined, updatedAt: Date.now() });
}

export const NEXT_STATUS: Record<CodingProjectStatus, CodingProjectStatus> = {
  yapilacak: "devam",
  devam: "bitti",
  bitti: "yapilacak",
};

// ---- Çalışma kayıtları ----
export type CodingSessionInput = Omit<CodingSession, "id" | "createdAt">;

export const addCodingSession = (data: CodingSessionInput) =>
  db.codingSessions.add({ ...data, id: newId(), createdAt: Date.now() });

export const updateCodingSession = (id: ID, data: Partial<CodingSessionInput>) => db.codingSessions.update(id, data);

export const deleteCodingSession = (id: ID) => db.codingSessions.delete(id);

// ---- Haftalık hedef (ayarlar tablosunda) ----
export const WEEKLY_TARGET_KEY = "coding.weeklyMinutes";
export const DEFAULT_WEEKLY_TARGET = 300; // 5 saat

export const setWeeklyTarget = (minutes: number) => db.settings.put({ key: WEEKLY_TARGET_KEY, value: minutes });
