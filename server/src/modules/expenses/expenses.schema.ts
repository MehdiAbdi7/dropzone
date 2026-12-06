import { z } from "zod";

// Un vrai jour « AAAA-MM-JJ » (même règle que l'historique : une seule règle, sans `.regex()` séparé).
function isRealDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
export const day = z.string().refine(isRealDay, { error: "Une date qui existe, au format AAAA-MM-JJ" });
// Une période de charge fixe : un mois « 2026-12 » ou une année « 2026 ».
export const chargePeriod = z.string().regex(/^\d{4}(-(0[1-9]|1[0-2]))?$/, { error: "Un mois (AAAA-MM) ou une année (AAAA)" });

// Des dinars entiers, strictement positifs.
const amount = z.number().int({ error: "Un montant en dinars, sans virgule" }).min(1, { error: "Un montant supérieur à 0" }).max(1_000_000_000);
const text = (max: number) => z.string().trim().min(1).max(max);

export const periodQuerySchema = z.object({ from: day, to: day }).refine((value) => value.from <= value.to, { error: "La fin est avant le début", path: ["to"] });
export const chargesQuerySchema = z.object({ period: chargePeriod });

const fixedPeriod = z.enum(["month", "year"]);
// Un montant fixe et sa périodicité vont ensemble : tous les deux, ou aucun.
const pairedFixed = (value: { fixedAmount?: number | null; fixedPeriod?: string | null }) => (value.fixedAmount == null) === (value.fixedPeriod == null);
const pairedMessage = { error: "Une charge fixe a son montant habituel ET sa périodicité (chaque mois ou chaque année)", path: ["fixedPeriod"] };

export const createCategorySchema = z
  .object({
    name: text(60),
    isGoods: z.boolean().default(false),
    fixedAmount: amount.nullable().default(null),
    fixedPeriod: fixedPeriod.nullable().default(null),
  })
  .refine(pairedFixed, pairedMessage);
export const updateCategorySchema = z
  .object({ name: text(60), isGoods: z.boolean(), fixedAmount: amount.nullable(), fixedPeriod: fixedPeriod.nullable(), archived: z.boolean() })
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
// Cocher la charge fixe d'une catégorie pour un mois ou une année ; `amount` si le montant du mois n'est pas le montant habituel.
export const tickChargeSchema = z.object({ categoryId: z.number().int().positive(), period: chargePeriod, amount: amount.optional() });

export type CreateCategory = z.infer<typeof createCategorySchema>;
export type UpdateCategory = z.infer<typeof updateCategorySchema>;
export type CreateExpense = z.infer<typeof createExpenseSchema>;
export type UpdateExpense = z.infer<typeof updateExpenseSchema>;
