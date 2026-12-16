// Tarihi geçmiş sınav ve quiz'leri temizleme.
// Ödev/proje gibi teslimlere dokunulmaz (onlar tamamlanmadıysa "gecikmiş" olarak görünmeye devam eder).
// İçe aktarmada dersi bulunamayıp takvime eklenen sınavlar (kimliği "imp-exam-" ile başlar) da silinir.
// Bugünkü sınav gün bitene kadar kalır; ertesi gün silinir.
import { db } from "@/lib/db";
import type { ISODate } from "@/types";

const EXAM_TYPES = new Set(["sinav", "quiz"]);

/** `today`den önceki tarihli sınav/quiz kimlikleri */
export async function pastExamIds(today: ISODate): Promise<string[]> {
  const past = await db.assessments.where("dueDate").below(today).toArray();
  return past.filter((a) => EXAM_TYPES.has(a.type)).map((a) => a.id);
}

/** Tarihi geçmiş sınav/quiz'leri siler; silinen sayısını döndürür */
export async function removePastExams(today: ISODate): Promise<number> {
  const ids = await pastExamIds(today);
  if (ids.length) await db.assessments.bulkDelete(ids);
  const events = (await db.events.where("date").below(today).toArray()).filter((e) => e.id.startsWith("imp-exam-"));
  if (events.length) await db.events.bulkDelete(events.map((e) => e.id));
  return ids.length + events.length;
}
