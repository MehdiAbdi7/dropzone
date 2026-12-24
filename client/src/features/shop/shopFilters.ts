// Marque et budget dans le catalogue du comptoir. La Boutique cherche autrement depuis le 24/12 (deviceSearch.ts). Sans React.
import type { BrandSeries } from "@/types/api";
import { type Budget, filterByBudget } from "./budget";
import { deviceBrandOptions, type PickerOption } from "./filterOptions";

// Toutes les marques, toujours. Celle qui n'a rien dans le budget le dit, au lieu d'un zéro.
export function brandChoices(groups: BrandSeries[], budget: Budget | null): PickerOption[] {
  const matching = filterByBudget(groups, budget);
  return deviceBrandOptions(groups, 0).map((option) => {
    const count = matching.find((group) => group.brand.slug === option.value)?.series.length ?? 0;
    return count > 0 ? { ...option, detail: `${count} série${count > 1 ? "s" : ""}` } : { ...option, detail: "hors budget", outOfBudget: true };
  });
}
