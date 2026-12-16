// Görevler sayfası. Bölüm kapalıyken (lib/features.ts) adres ana ekrana yönlenir;
// görevler Bugün ekranındaki Yapılacaklar kartından yönetilir, veriler yerinde durur.
import { redirect } from "next/navigation";
import { TODOS_ENABLED } from "@/lib/features";
import { TodosPage } from "@/features/todos/TodosPage";

export default function YapilacaklarPage() {
  if (!TODOS_ENABLED) redirect("/");
  return <TodosPage />;
}
