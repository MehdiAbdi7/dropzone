import { z } from "zod";

// Des dinars entiers, jamais négatifs.
const amount = z.number().int({ error: "Un montant en dinars, sans virgule" }).min(0).max(100_000_000);

export const openCashSchema = z.object({ openingFloat: amount });
// `date` : compter la caisse d'un jour passé, fermée toute seule (09/12).
export const closeCashSchema = z.object({ countedCash: amount, date: z.iso.date().optional() });
