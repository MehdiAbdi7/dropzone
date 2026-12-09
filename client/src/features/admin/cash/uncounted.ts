import type { CashToday } from "@/features/admin/api/cashApi";

// Le nombre de journées de caisse qui attendent leur comptage (10/12) : les jours passés fermés tout seuls, plus celle
// d'aujourd'hui si elle l'est déjà. C'est le chiffre de la pastille sur le bouton Caisse.
export function uncountedDays(data: Pick<CashToday, "day" | "toCount"> | undefined): number {
  if (!data) return 0;
  const today = data.day?.closedAt && data.day.countedCash === null ? 1 : 0;
  return today + (data.toCount?.length ?? 0);
}
