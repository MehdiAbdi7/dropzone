import type { BrandSeries, SeriesSummary } from "@/types/api";
import type { PickerOption } from "./filterOptions";

// Le tri des PC portables par usage (14/12) : les valeurs « Usage » des fiches, regroupées en quatre choix. `slug` est
// ce qui s'écrit dans l'adresse (`?usage=gaming`).
export const USAGE_GROUPS = [
  { slug: "gaming", label: "Gaming", values: ["Gaming"] },
  { slug: "bureautique", label: "Bureautique", values: ["Bureautique professionnelle", "Bureautique et usage familial"] },
  { slug: "creation", label: "Création et calcul", values: ["Création et multimédia", "Création et usage professionnel", "Station de travail"] },
  { slug: "leger", label: "Léger et 2-en-1", values: ["Ultraportable", "2-en-1 tactile"] },
];

// Le choix lu dans l'adresse ; `null` (tous les usages) pour une valeur absente ou inconnue.
export const usageFrom = (slug: string | null): string | null => (USAGE_GROUPS.some((group) => group.slug === slug) ? slug : null);

export const usageLabel = (slug: string | null) => USAGE_GROUPS.find((group) => group.slug === slug)?.label ?? null;

export function matchesUsage(value: string | null | undefined, slug: string | null): boolean {
  if (!slug) return true;
  return USAGE_GROUPS.some((group) => group.slug === slug && group.values.includes(value ?? ""));
}

const inUsage = (series: SeriesSummary, slug: string | null) => !slug || (series.usages ?? []).some((value) => matchesUsage(value, slug));

// Les séries de cet usage ; une marque qui n'en a aucune disparaît.
export function filterByUsage(groups: BrandSeries[], slug: string | null): BrandSeries[] {
  if (!slug) return groups;
  return groups.map((group) => ({ ...group, series: group.series.filter((series) => inUsage(series, slug)) })).filter((group) => group.series.length > 0);
}

export const hasUsages = (groups: BrandSeries[]) => groups.some((group) => group.series.some((series) => (series.usages ?? []).length > 0));

// Les lignes de la liste « Usage », avec le nombre de séries de la marque affichée.
export function usageOptions(series: SeriesSummary[]): PickerOption[] {
  return [
    { value: null, label: "Tous les usages", detail: String(series.length), logoUrl: null },
    ...USAGE_GROUPS.map((group) => ({ value: group.slug, label: group.label, detail: String(series.filter((one) => inUsage(one, group.slug)).length), logoUrl: null })),
  ];
}
