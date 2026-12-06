import type { FixedCharge } from "@/features/admin/api/expensesApi";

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

// Le mois et l'année d'un jour : « 2026-12-10 » → « 2026-12 » et « 2026 » (les clés d'une charge fixe).
export const monthOf = (day: string): string => day.slice(0, 7);
export const yearOf = (day: string): string => day.slice(0, 4);

// « 2026-12 » est un mois, « 2026 » une année.
export const periodUnit = (period: string): "month" | "year" => (period.length === 4 ? "year" : "month");

// Les sortes de catégories (CategoriesDialog) et ce qu'on envoie à l'API pour chacune. Une charge fixe a besoin de son montant
// habituel ET de sa périodicité ; un achat de marchandise n'est jamais une charge fixe. Texte : le problème à afficher.
export type CategoryKind = "ordinary" | "monthly" | "yearly" | "goods";
export type FixedBody = { isGoods: boolean; fixedAmount: number | null; fixedPeriod: "month" | "year" | null };
export function fixedBody(kind: CategoryKind, amount: string): FixedBody | string {
  if (kind === "monthly" || kind === "yearly") {
    const value = parseAmount(amount);
    if (value === null) return "Une charge fixe a besoin de son montant habituel (modifiable à chaque période).";
    return { isGoods: false, fixedAmount: value, fixedPeriod: kind === "monthly" ? "month" : "year" };
  }
  return { isGoods: kind === "goods", fixedAmount: null, fixedPeriod: null };
}

// Où en sont les charges fixes d'une période (un mois ou une année) : combien de cases cochées, et ce qui reste à payer (au montant habituel).
export function chargesProgress(charges: FixedCharge[]): { paid: number; total: number; remaining: number } {
  const open = charges.filter((charge) => charge.expense === null);
  return {
    paid: charges.length - open.length,
    total: charges.length,
    remaining: open.reduce((sum, charge) => sum + charge.usualAmount, 0),
  };
}

// L'adresse de la page Dépenses pour une période : « /admin/depenses?p=month&d=2026-12-10 » (comme l'Historique, la vue vit
// dans l'adresse : recharger ou revenir en arrière retrouve la même période).
export const expensesHref = (view: { kind: string; anchor: string }): string => `/admin/depenses?${new URLSearchParams({ p: view.kind, d: view.anchor })}`;
