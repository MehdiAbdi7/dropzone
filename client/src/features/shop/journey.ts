// Le parcours d'achat en haut de la fiche d'un appareil (25/11, demande de Mehdi), sans React : ce que le client a choisi pour
// arriver là, et la page où changer chaque choix. Tout se choisit sur la page de la catégorie (24/12) : le retour et chaque étape y
// ramènent, sur la bonne marque, la bonne série ou le bon modèle.
import { withoutBrand } from "@/config/brandLogos";
import { CONDITION_LABELS, SHORT_CATEGORY } from "@/config/catalog";
import type { ProductDetail } from "@/types/api";
import { modelHref, seriesHref } from "./links";
import { usesVariantViewer } from "./variantViewerRules";

export type JourneyCondition = "new" | "refurbished";
export type JourneyStepKey = "category" | "brand" | "series" | "model" | "condition" | "color";
// La dernière étape est la fiche elle-même : pas de lien, et `value` est `null` tant que rien n'y est choisi.
// `brand` : la marque dont le logo s'écrit devant la valeur.
export type JourneyStep = { key: JourneyStepKey; label: string; value: string | null; href: string | null; brand?: string };

type JourneyProduct = Pick<ProductDetail, "name" | "slug" | "category" | "brand" | "series" | "colors">;

export function productJourney(product: JourneyProduct, condition: JourneyCondition, choice: string | null): JourneyStep[] {
  const { category, brand, series } = product;
  const categoryPage = `/boutique/${category.slug}`;
  const model = modelHref(category.slug, product.slug);
  return [
    { key: "category", label: "Catégorie", value: SHORT_CATEGORY[category.kind] ?? category.name, href: "/boutique" },
    // La marque et la série font une seule étape (11/12, remarque de Mehdi) ; la marque seule quand il n'y a pas de série.
    series && brand
      ? { key: "series", label: "Marque et série", value: series.name, href: `${categoryPage}/${brand.slug}`, brand: brand.name }
      : { key: "brand", label: "Marque", value: brand?.name ?? "Autres", href: categoryPage, brand: brand?.name },
    // La marque est déjà écrite à l'étape d'avant : la répéter coupait le nom du modèle (27/12).
    { key: "model", label: "Modèle", value: brand ? withoutBrand(product.name, brand.name) : product.name, href: series && brand ? seriesHref(category.slug, brand.slug, series.slug) : categoryPage },
    { key: "condition", label: "État", value: CONDITION_LABELS[condition], href: model },
    { key: "color", label: usesVariantViewer(product) ? "Votre appareil" : "Couleur et offres", value: choice, href: null },
  ];
}

// La flèche de retour : l'étape d'avant, c'est-à-dire la page de la catégorie ouverte sur ce modèle.
export const journeyBackHref = (steps: JourneyStep[]): string | null => steps.at(-2)?.href ?? null;
