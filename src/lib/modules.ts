// Alttaki sekme çubuğunda görünen modüller.
// Yeni sekme eklemek için: src/app altında klasör aç + buraya bir satır ekle.
import { CLUB_ENABLED, TODOS_ENABLED } from "./features";
import { BookOpen, CalendarDays, Code, ListTodo, Sun, Swords, Wallet, type LucideIcon } from "lucide-react";

export interface AppModule {
  href: string;
  label: string;
  icon: LucideIcon;
}

const ALL_MODULES: AppModule[] = [
  { href: "/", label: "Bugün", icon: Sun },
  { href: "/takvim", label: "Takvim", icon: CalendarDays },
  { href: "/dersler", label: "Dersler", icon: BookOpen },
  { href: "/yapilacaklar", label: "Görevler", icon: ListTodo },
  { href: "/kulup", label: "Kulüp", icon: Swords },
  { href: "/butce", label: "Bütçe", icon: Wallet },
  { href: "/kodlama", label: "Kodlama", icon: Code },
];

// Kapalı bölümler alt çubukta görünmez (bkz. lib/features.ts)
const HIDDEN = new Set([...(CLUB_ENABLED ? [] : ["/kulup"]), ...(TODOS_ENABLED ? [] : ["/yapilacaklar"])]);
export const MODULES: AppModule[] = ALL_MODULES.filter((m) => !HIDDEN.has(m.href));
