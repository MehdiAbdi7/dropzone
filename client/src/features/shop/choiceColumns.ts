import { warrantyRange } from "@/config/warranty";
import type { ProductDetail } from "@/types/api";
import { colorHref, kindIcon, ofColor } from "./colors";
import { uniformPhoto } from "./photos";
import { conditionSummary } from "./stock";
import { modelSpecs } from "./specRows";
import { conditionHref } from "./variantViewerRules";

// L'affiche de choix (05/11, ordre inversé le 23/11) : Neuf scellé ou Occasion d'abord, puis la couleur pour le neuf
// seulement, au style de l'affiche de la série. Une colonne par choix, sur la lueur de sa couleur ; `href` null :
// la colonne est grisée, barrée, sans lien (rien en stock).
export type ChoiceColumnData = {
  key: string;
  title: string;
  image: string;
  // Un nom de couleur (sa teinte vient de la palette), null = lueur neutre.
  glow: string | null;
  badge: "new" | "deal" | null;
  subtitle: string | null;
  lines: string[];
  price: { prefix: string; value: number } | null;
  href: string | null;
  // Les prix en stock de la colonne, pour la griser quand aucun ne rentre dans le budget.
  prices?: number[];
  // Les mêmes lignes que sur l'affiche de la série (18/12, demande de Mehdi) : les caractéristiques du modèle, et les couleurs
  // qu'on a en stock dans cet état.
  specs: [string, string][];
  colors: string[];
};

// Une couleur montre sa propre photo, sinon l'icône de la catégorie : la photo du modèle
// mettait la même image sur toutes les couleurs (06/11). Sans couleur choisie, la photo du
// produit.
export function imageOf(product: Pick<ProductDetail, "colors" | "images" | "category">, color: string | null): string {
  const photo = color ? product.colors.find((item) => item.name === color)?.photoUrl : product.images[0]?.url;
  return photo ?? kindIcon(product.category.kind);
}

// La photo du modèle (23/11, demande de Mehdi : sur les deux cartes Neuf scellé et Occasion) : celle du produit, sinon
// la photo de la couleur de l'affiche, sinon celle d'une autre couleur, sinon l'icône de la catégorie.
export function modelImage(product: Pick<ProductDetail, "colors" | "images" | "category" | "posterColor">): string {
  const posterPhoto = product.colors.find((item) => item.name === product.posterColor)?.photoUrl;
  const anyPhoto = product.colors.find((item) => item.photoUrl)?.photoUrl;
  return product.images[0]?.url ?? posterPhoto ?? anyPhoto ?? kindIcon(product.category.kind);
}

// Ce qui change d'une variante de PC à l'autre ne figure pas sur l'affiche d'un modèle de PC (comme côté API, series.service.ts).
const LAPTOP_VARIANT_SPECS = [
  "Processeur", "Détail du processeur", "Carte graphique", "Graphique intégré", "Mémoire graphique", "RAM", "Type de mémoire", "Stockage",
];

// Les caractéristiques de l'affiche : 5 lignes sur un téléphone, 4 ailleurs, dans l'ordre voulu.
export function posterSpecLines(product: ProductDetail): [string, string][] {
  const laptop = product.category.kind === "laptop";
  return modelSpecs(product, false)
    .filter(([key]) => !laptop || !LAPTOP_VARIANT_SPECS.includes(key))
    .slice(0, product.category.kind === "phone" ? 5 : 4);
}

export function conditionColumns(product: ProductDetail, color: string | null): ChoiceColumnData[] {
  const variants = color ? ofColor(product.variants, color) : product.variants;
  const summary = conditionSummary(variants);
  const fresh = variants.filter((v) => v.condition === "new");
  const deals = variants.filter((v) => v.condition === "refurbished");
  const newPrices = new Set(fresh.filter((v) => v.stock > 0).map((v) => v.price));
  const href = (step: "neuf" | "occasion") =>
    color ? colorHref(product.slug, color, step) : conditionHref(product, step === "neuf" ? "new" : "refurbished");
  // Sans couleur (la première étape) : la photo du modèle ; un ancien lien avec `?couleur=` garde la photo de sa couleur.
  // Recadrées (25/11) : tous les téléphones à la même hauteur, dans le cadre de leur famille de photos.
  const specs = posterSpecLines(product);
  // Les couleurs en stock dans l'état de la colonne.
  const colorsIn = (list: typeof variants) =>
    product.colors.map((one) => one.name).filter((name) => list.some((v) => v.stock > 0 && v.options.Couleur === name));
  const common = {
    image: color ? uniformPhoto(imageOf(product, color), "color") : uniformPhoto(modelImage(product), "model"),
    glow: color ?? product.posterColor,
    subtitle: null,
  };
  const n = summary.refurbishedCount;
  const warranty = (list: typeof variants) => {
    const label = warrantyRange(list);
    return label ? [label] : [];
  };

  return [
    {
      ...common,
      key: "new",
      specs,
      colors: colorsIn(fresh),
      prices: [...newPrices],
      badge: "new",
      title: "Dans sa boîte scellée",
      price: summary.newFrom !== null ? { prefix: newPrices.size > 1 ? "À partir de " : "", value: summary.newFrom } : null,
      lines:
        summary.newFrom !== null
          ? [`${summary.newStock} neuf${summary.newStock > 1 ? "s" : ""} disponible${summary.newStock > 1 ? "s" : ""}`, ...warranty(fresh)]
          : ["Aucun neuf scellé en stock pour le moment"],
      href: summary.newFrom !== null ? href("neuf") : null,
    },
    {
      ...common,
      key: "deal",
      specs,
      colors: colorsIn(deals),
      prices: deals.filter((v) => v.stock > 0).map((v) => v.price),
      badge: "deal",
      title: "Testé et décrit pièce par pièce",
      price: summary.refurbishedFrom !== null ? { prefix: "À partir de ", value: summary.refurbishedFrom } : null,
      lines:
        summary.refurbishedFrom !== null
          ? [`${n} occasion${n > 1 ? "s" : ""} disponible${n > 1 ? "s" : ""}`, ...warranty(deals)]
          : ["Aucune occasion en stock pour le moment"],
      href: summary.refurbishedFrom !== null ? href("occasion") : null,
    },
  ];
}
