import type { ReservationSettings } from "@/features/admin/api/storeApi";
import { hoursOn, type StoreHours } from "@/lib/algiersTime";
import { formatPrice } from "@/lib/format";

// Ce que disent les tuiles de la page Réglages (23/12) : la valeur actuelle en une ligne. Fonctions pures.

// « Aujourd'hui : 09h00 à 19h00 » ou « Aujourd'hui : fermé ».
export function hoursSummary(hours: StoreHours, today: string): string {
  const day = hoursOn(hours, today);
  return day ? `Aujourd'hui : ${day.openingTime.replace(":", "h")} à ${day.closingTime.replace(":", "h")}` : "Aujourd'hui : fermé";
}

// Sans avance ou sans aucun numéro, le site ne propose pas la réservation (la même règle que l'API).
export const reservationActive = ({ advance, baridiNumber, ccpNumber }: ReservationSettings) =>
  advance > 0 && (baridiNumber.trim() !== "" || ccpNumber.trim() !== "");

export const reservationSummary = (settings: ReservationSettings) =>
  reservationActive(settings) ? `Avance de ${formatPrice(settings.advance)}` : "Coupée : il manque l'avance ou un numéro";
