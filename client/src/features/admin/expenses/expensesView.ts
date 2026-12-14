import type { CategoryInput, FixedCharge } from "@/features/admin/api/expensesApi";

// Les petits calculs de la page Dépenses (06/12), sans écran. Testés dans expensesView.test.ts.

// Le bénéfice net : le bénéfice des ventes (déjà net du prix d'achat des produits vendus) moins les charges de la période.
// Les achats de marchandise n'y entrent pas : leur coût est déjà dans le bénéfice des ventes.
export const netProfit = (profit: number, operating: number): number => profit - operating;

// Un montant tapé dans un champ : des dinars entiers strictement positifs (les espaces des milliers sont permises), sinon null.
export function parseAmount(text: string): number | null {
  const digits = text.replace(/\s/g, "");
  if (!/^\d+$/.test(digits)) return null;
  const value = Number(digits);
  return value > 0 ? value : null;
}

// Le rythme d'une charge fixe, écrit comme on le dit : « tous les mois », « tous les 6 mois », « tous les 2 ans ».
export function rhythmLabel(every: number, unit: "month" | "year"): string {
  if (every === 1) return unit === "month" ? "tous les mois" : "tous les ans";
  return `tous les ${every} ${unit === "month" ? "mois" : "ans"}`;
}

// Les sortes de catégories (CategoriesDialog) et ce qu'on envoie à l'API pour chacune. Une charge fixe a besoin de son
// montant, de son rythme ET de sa première échéance ; un achat de marchandise n'est jamais une charge fixe. Texte : le
// problème à afficher.
export type CategoryKind = "ordinary" | "fixed" | "goods";
export type FixedFields = { amount: string; every: string; unit: "month" | "year"; start: string };
export type FixedBody = Pick<CategoryInput, "isGoods" | "fixedAmount" | "fixedPeriod" | "fixedEvery" | "fixedStart">;
export function fixedBody(kind: CategoryKind, fields: FixedFields): FixedBody | string {
  if (kind !== "fixed") return { isGoods: kind === "goods", fixedAmount: null, fixedPeriod: null, fixedEvery: null, fixedStart: null };
  const amount = parseAmount(fields.amount);
  if (amount === null) return "Une charge fixe a besoin de son montant habituel (modifiable à chaque paiement).";
  const every = parseAmount(fields.every);
  if (every === null || every > 120) return "« Tous les » : un nombre entre 1 et 120.";
  if (!fields.start) return "Choisis la date de la première échéance.";
  return { isGoods: false, fixedAmount: amount, fixedPeriod: fields.unit, fixedEvery: every, fixedStart: fields.start };
}

// Les charges en retard : combien, et ce qu'elles coûtent au montant habituel (une échéance comptée par charge).
export function overdueCharges(charges: FixedCharge[]): { count: number; amount: number } {
  const late = charges.filter((charge) => charge.overdue);
  return { count: late.length, amount: late.reduce((sum, charge) => sum + charge.usualAmount, 0) };
}

// L'adresse de la page Dépenses pour une période : « /admin/depenses?p=month&d=2026-12-10 » (comme l'Historique, la vue vit
// dans l'adresse : recharger ou revenir en arrière retrouve la même période).
export const expensesHref = (view: { kind: string; anchor: string }): string => `/admin/depenses?${new URLSearchParams({ p: view.kind, d: view.anchor })}`;
