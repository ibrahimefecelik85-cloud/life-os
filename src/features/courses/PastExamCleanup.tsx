"use client";
// Uygulama açılınca (ve gün değişince) tarihi geçmiş sınav/quiz'leri siler. Ekranda bir şey göstermez.
import { useEffect } from "react";
import { useNow } from "@/hooks/useNow";
import { toISODate } from "@/lib/dates";
import { removePastExams } from "./exams";

export function PastExamCleanup() {
  const now = useNow();
  const today = now ? toISODate(now) : null;
  useEffect(() => {
    if (today) removePastExams(today).catch(() => {});
  }, [today]);
  return null;
}
