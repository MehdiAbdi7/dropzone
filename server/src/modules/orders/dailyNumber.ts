import type { Prisma } from "../../generated/prisma/client.js";
import { algiersDate } from "../../utils/algiersTime.js";
import { isNumbered, issueOfflineNumber, type OfflineStamp } from "../offline/offline.service.js";

// Le numéro du jour d'une commande (14/11) : il repart à 1 chaque jour à minuit, heure d'Alger.
// Avec le jour, il forme le numéro montré, « 061226-01 » (06/12, utils/reference.ts).
//
// Une seule requête, atomique : « crée la ligne du jour à 1, ou ajoute 1 si elle existe, et rends
// la valeur ». Deux commandes simultanées verrouillent la même ligne l'une après l'autre : elles
// ne reçoivent jamais le même numéro.
//
// Une vente faite sans réseau (09/12) ne touche pas ce compteur : elle porte le numéro de son téléphone (voir
// offline.service.ts), pour que le client ait tout de suite son numéro définitif.
export async function issueDailyNumber(
  tx: Prisma.TransactionClient,
  now: Date,
  offline?: OfflineStamp,
): Promise<{ dailyNumber: number; businessDate: Date }> {
  if (isNumbered(offline)) return issueOfflineNumber(tx, offline, "order");
  const day = algiersDate(now);
  const [row] = await tx.$queryRaw<{ value: number }[]>`
    INSERT INTO daily_counters (date, value) VALUES (${day}::date, 1)
    ON CONFLICT (date) DO UPDATE SET value = daily_counters.value + 1
    RETURNING value`;
  return { dailyNumber: row.value, businessDate: new Date(`${day}T00:00:00Z`) };
}

// La même chose pour les réparations (06/12), avec leur propre compteur. Un nom de table ne peut pas être un
// paramètre d'une requête SQL, d'où la deuxième fonction.
export async function issueRepairDailyNumber(
  tx: Prisma.TransactionClient,
  now: Date,
  offline?: OfflineStamp,
): Promise<{ dailyNumber: number; businessDate: Date }> {
  if (isNumbered(offline)) return issueOfflineNumber(tx, offline, "repair");
  const day = algiersDate(now);
  const [row] = await tx.$queryRaw<{ value: number }[]>`
    INSERT INTO repair_daily_counters (date, value) VALUES (${day}::date, 1)
    ON CONFLICT (date) DO UPDATE SET value = repair_daily_counters.value + 1
    RETURNING value`;
  return { dailyNumber: row.value, businessDate: new Date(`${day}T00:00:00Z`) };
}
