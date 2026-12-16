// Kulüp sayfası. Bölüm kapalıyken (lib/features.ts) adres ana ekrana yönlenir; veriler yerinde durur.
import { redirect } from "next/navigation";
import { CLUB_ENABLED } from "@/lib/features";
import { ClubPage } from "@/features/club/ClubPage";

export default function KulupPage() {
  if (!CLUB_ENABLED) redirect("/");
  return <ClubPage />;
}
