// Le budget (17/12) : le client donne un minimum, un maximum ou les deux. La Boutique ne montre que les appareils en stock
// dedans (deviceSearch.ts, 24/12) ; le catalogue du comptoir, les séries qui en ont un (`filterByBudget`).
import { formatPrice } from "@/lib/format";
import type { BrandSeries, SeriesSummary } from "@/types/api";

export type Budget = { min: number | null; max: number | null };

const amount = (text: string | null): number | null => Number((text ?? "").replace(/\D/g, "")) || null;

// Des bornes tapées à l'envers sont remises dans l'ordre ; rien de saisi : pas de budget.
export function makeBudget(minText: string | null, maxText: string | null): Budget | null {
  const [min, max] = [amount(minText), amount(maxText)];
  if (min === null && max === null) return null;
  return min !== null && max !== null && min > max ? { min: max, max: min } : { min, max };
}

export const inBudget = (price: number, budget: Budget) => (budget.min === null || price >= budget.min) && (budget.max === null || price <= budget.max);

const seriesPrices = (series: SeriesSummary): number[] => series.prices ?? (series.fromPrice === null ? [] : [series.fromPrice]);

export function filterByBudget(groups: BrandSeries[], budget: Budget | null): BrandSeries[] {
  if (!budget) return groups;
  return groups
    .map((group) => ({ ...group, series: group.series.filter((series) => seriesPrices(series).some((price) => inBudget(price, budget))) }))
    .filter((group) => group.series.length > 0);
}

// Quand rien ne rentre : le prix le plus proche de la fourchette, d'un côté ou de l'autre.
export function nearestOutside(prices: number[], budget: Budget): number | null {
  const gap = (price: number) => (budget.min !== null && price < budget.min ? budget.min - price : budget.max !== null ? price - budget.max : 0);
  return prices.length === 0 ? null : prices.reduce((best, price) => (gap(price) < gap(best) ? price : best));
}

export function budgetLabel({ min, max }: Budget): string {
  // « DA » une seule fois : le texte tient en entier dans son champ.
  if (min !== null && max !== null) return `${formatPrice(min).replace(/\s*DA$/, "")} à ${formatPrice(max)}`;
  return max !== null ? `Jusqu'à ${formatPrice(max)}` : `Dès ${formatPrice(min ?? 0)}`;
}

// Sur le bouton d'un téléphone étroit : en milliers (« 50 à 100 k DA »).
export function budgetShort({ min, max }: Budget): string {
  const k = (value: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(value / 1000);
  if (min !== null && max !== null) return `${k(min)} à ${k(max)} k`;
  return max !== null ? `Max ${k(max)} k` : `Dès ${k(min ?? 0)} k`;
}

export const budgetFrom = (search: URLSearchParams): Budget | null => makeBudget(search.get("min"), search.get("max"));

// L'adresse avec ce budget (un lien copié le garde), les autres paramètres conservés.
export function budgetSearch(current: string, budget: Budget | null): string {
  const search = new URLSearchParams(current);
  for (const key of ["min", "max"] as const) {
    const value = budget?.[key];
    if (value) search.set(key, String(value));
    else search.delete(key);
  }
  return search.toString();
}
