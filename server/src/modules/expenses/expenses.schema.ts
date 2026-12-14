import { z } from "zod";

// Un vrai jour « AAAA-MM-JJ » (même règle que l'historique : une seule règle, sans `.regex()` séparé).
function isRealDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
export const day = z.string().refine(isRealDay, { error: "Une date qui existe, au format AAAA-MM-JJ" });
// Des dinars entiers, strictement positifs.
const amount = z.number().int({ error: "Un montant en dinars, sans virgule" }).min(1, { error: "Un montant supérieur à 0" }).max(1_000_000_000);
const text = (max: number) => z.string().trim().min(1).max(max);

export const periodQuerySchema = z.object({ from: day, to: day }).refine((value) => value.from <= value.to, { error: "La fin est avant le début", path: ["to"] });

const fixedPeriod = z.enum(["month", "year"]);
const fixedEvery = z.number().int().min(1, { error: "Tous les 1 au minimum" }).max(120);
// Montant, rythme (tous les N mois ou ans) et première échéance d'une charge fixe vont ensemble : les quatre, ou aucun.
type Fixed = { fixedAmount?: number | null; fixedPeriod?: string | null; fixedEvery?: number | null; fixedStart?: string | null };
const completeFixed = (value: Fixed) => new Set([value.fixedAmount, value.fixedPeriod, value.fixedEvery, value.fixedStart].map((field) => field == null)).size === 1;
const fixedMessage = { error: "Une charge fixe a son montant, son rythme et sa première échéance", path: ["fixedStart"] };

export const createCategorySchema = z
  .object({
    name: text(60),
    isGoods: z.boolean().default(false),
    fixedAmount: amount.nullable().default(null),
    fixedPeriod: fixedPeriod.nullable().default(null),
    fixedEvery: fixedEvery.nullable().default(null),
    fixedStart: day.nullable().default(null),
  })
  .refine(completeFixed, fixedMessage);
export const updateCategorySchema = z
  .object({ name: text(60), isGoods: z.boolean(), fixedAmount: amount.nullable(), fixedPeriod: fixedPeriod.nullable(), fixedEvery: fixedEvery.nullable(), fixedStart: day.nullable(), archived: z.boolean() })
  .partial()
  .refine((value) => Object.keys(value).length > 0, { error: "Rien à changer" });

export const createExpenseSchema = z.object({
  categoryId: z.number().int().positive(),
  description: text(120),
  amount,
  spentOn: day,
  note: text(500).nullable().default(null),
});
export const updateExpenseSchema = z
  .object({ categoryId: z.number().int().positive(), description: text(120), amount, spentOn: day, note: text(500).nullable() })
  .partial()
  .refine((value) => Object.keys(value).length > 0, { error: "Rien à changer" });
export const voidExpenseSchema = z.object({ reason: text(200) });
// Payer une échéance d'une charge fixe : `dueOn` l'échéance, `paidOn` le jour du paiement, `amount` s'il diffère de l'habituel.
export const payChargeSchema = z.object({ categoryId: z.number().int().positive(), dueOn: day, paidOn: day, amount: amount.optional() });

export type CreateCategory = z.infer<typeof createCategorySchema>;
export type UpdateCategory = z.infer<typeof updateCategorySchema>;
export type CreateExpense = z.infer<typeof createExpenseSchema>;
export type UpdateExpense = z.infer<typeof updateExpenseSchema>;
export type PayCharge = z.infer<typeof payChargeSchema>;
