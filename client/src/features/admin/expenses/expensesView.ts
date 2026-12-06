import type { MonthlyCharge } from "@/features/admin/api/expensesApi";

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

// Le mois d'un jour : « 2026-12-10 » → « 2026-12 » (la clé d'une charge fixe).
export const monthOf = (day: string): string => day.slice(0, 7);

// Où en sont les charges fixes du mois : combien de cases cochées, et ce qui reste à payer (au montant habituel).
export function chargesProgress(charges: MonthlyCharge[]): { paid: number; total: number; remaining: number } {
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
