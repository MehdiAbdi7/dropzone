// Marque, usage et budget ensemble (17/12, remarque de Mehdi : le bouton « Marque » se vidait en choisissant « Gaming »
// sur MacBook, et la liste des usages montrait des zéros). Une règle pour les trois : aucune ligne sans rien derrière, et
// quand un choix ne laisse rien chez la marque affichée, on passe à une marque qui en a, en le disant. Sans React.
import type { BrandSeries } from "@/types/api";
import { type Budget, filterByBudget } from "./budget";
import { deviceBrandOptions, type PickerOption } from "./filterOptions";
import { filterByUsage, USAGE_GROUPS, usageLabel } from "./usage";

const countIn = (groups: BrandSeries[], slug: string | null | undefined) => groups.find((group) => group.brand.slug === slug)?.series.length ?? 0;

// Toutes les marques, toujours : le bouton ne peut plus se retrouver vide, et aucune n'est hors d'atteinte. Celle qui n'a
// rien avec les autres filtres le dit, au lieu d'un zéro.
export function brandChoices(groups: BrandSeries[], usage: string | null, budget: Budget | null, othersCount: number): PickerOption[] {
  const matching = filterByBudget(filterByUsage(groups, usage), budget);
  return deviceBrandOptions(groups, othersCount).map((option) => {
    if (!groups.some((group) => group.brand.slug === option.value)) return option;
    const count = countIn(matching, option.value);
    if (count > 0) return { ...option, detail: `${count} série${count > 1 ? "s" : ""}` };
    return { ...option, detail: countIn(filterByUsage(groups, usage), option.value) === 0 ? `sans ${usageLabel(usage)}` : "hors budget" };
  });
}

// Seuls les usages qui ont quelque chose dans le budget, toutes marques confondues (et celui qui est choisi). Quand la
// marque affichée n'en a pas, la ligne dit chez qui le trouver.
export function usageChoices(groups: BrandSeries[], brand: string | null | undefined, usage: string | null, budget: Budget | null): PickerOption[] {
  const affordable = filterByBudget(groups, budget);
  const all = countIn(affordable, brand);
  const lines = USAGE_GROUPS.flatMap((choice) => {
    const found = filterByUsage(affordable, choice.slug);
    if (found.length === 0 && choice.slug !== usage) return [];
    const here = countIn(found, brand);
    const elsewhere = found.map((group) => group.brand.name);
    const detail =
      here > 0 ? `${here} série${here > 1 ? "s" : ""}` : elsewhere.length === 0 ? "hors budget" : `chez ${elsewhere[0]}${elsewhere.length > 1 ? ` +${elsewhere.length - 1}` : ""}`;
    return [{ value: choice.slug, label: choice.label, detail, logoUrl: null }];
  });
  return [{ value: null, label: "Tous les usages", detail: all > 0 ? `${all} série${all > 1 ? "s" : ""}` : "", logoUrl: null }, ...lines];
}

// La marque à montrer après un changement de filtre : la même si elle a de quoi, sinon la première qui en a. Rien nulle
// part : on reste, la page dit pourquoi.
export function brandAfter(groups: BrandSeries[], usage: string | null, budget: Budget | null, brand: string | null | undefined): string | null {
  const matching = filterByBudget(filterByUsage(groups, usage), budget);
  if (brand && countIn(matching, brand) > 0) return brand;
  return matching[0]?.brand.slug ?? brand ?? null;
}
