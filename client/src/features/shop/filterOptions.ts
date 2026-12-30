// Les lignes des listes de filtres de la Boutique (capsule, 25/11), sans React : ce que le bouton
// « Type », « Marque » montre quand on l'ouvre. Séparé du composant pour être testé seul : les
// libellés, les nombres et l'ordre se vérifient sans afficher de page.
import { findLibraryLogo } from "@/config/brandLogos";
import type { BrandSeries } from "@/types/api";

// `value` est ce que la page met dans l'adresse ; `null` veut dire « Tous » ou « Toutes » (le
// filtre est vide). `detail` est le petit texte gris à droite de la ligne.
export type PickerOption = {
  value: string | null;
  label: string;
  // Sur le bouton, quand le nom entier n'y tient pas ; la liste garde le nom entier.
  short?: string;
  detail: string;
  // Rien dans le budget choisi : `detail` le dit, en vert.
  outOfBudget?: boolean;
  logoUrl: string | null;
};

// La valeur de l'option « Autres » : les produits d'une catégorie qui n'ont pas de marque. Elle est
// ici (et non dans DeviceBrowser) pour que la liste et la page parlent de la même valeur.
export const OTHERS = "autres";

export const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? "s" : ""}`;

// Les marques d'une catégorie d'appareils (smartphones, tablettes, PC portables…), chacune avec
// son nombre de séries. « Autres » arrive en dernier, seulement s'il y a des produits sans marque.
export function deviceBrandOptions(groups: BrandSeries[], othersCount: number): PickerOption[] {
  const brands = groups.map((group) => ({
    value: group.brand.slug,
    label: group.brand.name,
    detail: plural(group.series.length, "série"),
    logoUrl: group.brand.logoUrl ?? findLibraryLogo(group.brand.name),
  }));
  if (othersCount === 0) {
    return brands;
  }
  return [...brands, { value: OTHERS, label: "Autres", detail: plural(othersCount, "modèle"), logoUrl: null }];
}
