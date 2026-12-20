import { z } from "zod";

// N'importe quelle heure du jour (11/12) : « 09:00 », « 16:45 ». Les créneaux de retrait partent de l'ouverture, toutes les
// 30 minutes.
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: "Une heure, par exemple 09:00 ou 16:45" });

const opensBeforeClosing = (hours: { openingTime: string; closingTime: string }) => hours.openingTime < hours.closingTime;
const order = { error: "La fermeture doit être après l'ouverture", path: ["closingTime"] };
const hoursSchema = z.object({ openingTime: time, closingTime: time }).refine(opensBeforeClosing, order);

export const storeHoursSchema = z
  .object({
    openingTime: time,
    closingTime: time,
    // Les horaires de chaque jour, mêmes numéros que `closedDays`.
    week: z.partialRecord(z.enum(["0", "1", "2", "3", "4", "5", "6"]), hoursSchema).default({}),
    // 0 = dimanche … 6 = samedi, comme Date.getUTCDay().
    closedDays: z
      .array(z.number().int().min(0).max(6))
      .max(6)
      .refine((days) => new Set(days).size === days.length, { error: "Un jour est en double" }),
  })
  .refine(opensBeforeClosing, order);

// Les horaires d'un jour précis (09/12).
const date = z.iso.date({ error: "Une date, par exemple 2026-12-09" });
export const dayHoursSchema = z.object({ date, openingTime: time, closingTime: time }).refine(opensBeforeClosing, order);
export const dayQuerySchema = z.object({ date });

// La pause des commandes en ligne (09/12) : strictement vrai ou faux, jamais « oui » ni 1.
export const onlineOrdersSchema = z.object({ paused: z.boolean({ error: "Vrai ou faux" }) });

// L'avance d'une réservation et les numéros BaridiMob et CCP, réglés par l'admin. Avance 0 ou aucun numéro : la
// réservation est coupée, le formulaire de commande ne la propose pas.
export const reservationSettingsSchema = z.object({
  advance: z
    .number({ error: "Saisissez l'avance en dinars (0 pour couper l'offre)" })
    .int({ error: "Un montant en dinars, sans virgule" })
    .min(0)
    .max(10_000_000),
  baridiNumber: z.string().trim().max(40, { error: "40 caractères au plus" }),
  ccpNumber: z.string().trim().max(40, { error: "40 caractères au plus" }).default(""),
});
export type ReservationSettings = z.infer<typeof reservationSettingsSchema>;
