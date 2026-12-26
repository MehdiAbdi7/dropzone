// « Nos occasions » (26/12, demande de Mehdi) : les mêmes rayons que la Boutique, avec seulement ce qu'on a en occasion. Sans React.
import type { Category } from "@/types/api";
import { findDevices, type FoundDevice, NO_NEED } from "./deviceSearch";

// Un rayon en occasion : son nombre de modèles, son prix de départ et ses marques, comptés comme sur sa page. `null` : on n'en a aucun.
export function dealShelf(category: Category, devices: FoundDevice[]): Category | null {
  const deals = findDevices(devices, { ...NO_NEED, brand: null, condition: "refurbished" });
  if (deals.length === 0) return null;
  return {
    ...category,
    productCount: deals.length,
    minPrice: Math.min(...deals.flatMap(({ offers }) => offers.map(({ price }) => price))),
    brands: category.brands.map((brand) => ({ ...brand, productCount: deals.filter((device) => device.brand === brand.slug).length })),
  };
}
