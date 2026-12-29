// La visionneuse de couleurs (25/11), sans React : toutes les couleurs d'un modèle avec leur stock dans
// chaque état, et la couleur à afficher. Le composant (ColorViewer) ne fait
// que les montrer. Une couleur indisponible n'est pas retirée : la visionneuse est une référence, on
// doit pouvoir voir le modèle dans toutes ses couleurs, achetables ou non.
import type { ProductDetail, Variant } from "@/types/api";
import { ofColor } from "./colors";
import type { JourneyCondition } from "./journey";
import { batteryText } from "@/lib/battery";

// Ce qui est en stock dans un état : le nombre d'appareils (une occasion est une pièce unique), le
// nombre d'exemplaires (un neuf) et le prix le plus bas.
export type ViewerStock = { count: number; stock: number; from: number };

export type ViewerColor = {
  name: string;
  photoUrl: string | null;
  new: ViewerStock | null;
  refurbished: ViewerStock | null;
};

// Une entrée par couleur du modèle, dans l'ordre. Une variante en rupture ne compte pas.
export function viewerColors(product: ProductDetail): ViewerColor[] {
  return product.colors.map((color) => {
    const stockOf = (condition: JourneyCondition): ViewerStock | null => {
      const inStock = ofColor(product.variants, color.name).filter(
        (variant) => variant.condition === condition && variant.stock > 0,
      );
      if (inStock.length === 0) {
        return null;
      }
      return {
        // Les choix de la page : un neuf par stockage (deux arrivages n'en font qu'un), chaque occasion.
        count: condition === "new" ? new Set(inStock.map(({ options, origin }) => JSON.stringify([Object.entries(options).sort(), origin ?? null]))).size : inStock.length,
        stock: inStock.reduce((sum, variant) => sum + variant.stock, 0),
        from: Math.min(...inStock.map((variant) => variant.price)),
      };
    };
    return { name: color.name, photoUrl: color.photoUrl, new: stockOf("new"), refurbished: stockOf("refurbished") };
  });
}

// Dans l'état demandé ; sans état connu (entrée de référence), dans au moins un des deux.
export function isAvailable(color: ViewerColor, condition: JourneyCondition | null): boolean {
  return condition ? color[condition] !== null : color.new !== null || color.refurbished !== null;
}

// La couleur montrée à l'arrivée : celle de l'adresse si le modèle l'a (même épuisée : la page le dit et propose les autres),
// sinon la première disponible, de préférence avec un appareil dans le budget (`fits`), sinon la première. `apercu` est l'ancien nom de `couleur` : ses liens déjà partagés marchent encore.
export function startIndex(colors: ViewerColor[], condition: JourneyCondition, params: ViewerParams, fits: (color: string) => boolean = () => true): number {
  const wanted = first(params.couleur) ?? first(params.preview);
  const asked = colors.findIndex((color) => color.name === wanted);
  if (asked >= 0) {
    return asked;
  }
  const ready = colors.filter((color) => isAvailable(color, condition));
  const start = ready.find((color) => fits(color.name)) ?? ready[0];
  return start ? colors.indexOf(start) : 0;
}

// La couleur suivante ou précédente, en boucle (la dernière revient à la première).
export function wrapIndex(count: number, index: number, delta: number): number {
  if (count <= 0) {
    return 0;
  }
  return (((index + delta) % count) + count) % count;
}

// Les couleurs disponibles autres que celle qu'on regarde : proposées quand elle ne l'est pas.
export function alternatives(
  colors: ViewerColor[],
  condition: JourneyCondition | null,
  except: number,
): { name: string; index: number }[] {
  return colors.flatMap((color, index) => (index !== except && isAvailable(color, condition) ? [{ name: color.name, index }] : []));
}

// Ce que la visionneuse peut acheter pour cette couleur dans cet état : les variantes en stock.
export function offerVariants(product: ProductDetail, colorName: string, condition: JourneyCondition): Variant[] {
  return ofColor(product.variants, colorName).filter((variant) => variant.condition === condition && variant.stock > 0);
}

// L'essentiel des appareils d'une couleur, en une ligne. L'état et la batterie ne valent que pour un appareil précis : avec
// plusieurs, on ne les écrit pas. Une valeur absente ne s'invente pas.
export function unitSummary(units: Variant[]): string {
  const only = units.length === 1 ? units[0] : null;
  const storages = [...new Set(units.flatMap((unit) => unit.options.Stockage ?? []))];
  const warranties = [...new Set(units.map((unit) => unit.warrantyMonths))];
  const stock = units.reduce((sum, unit) => sum + unit.stock, 0);
  const parts: string[] = [];
  if (storages.length > 0) parts.push(storages.join(" ou "));
  if (typeof only?.grade === "number") parts.push(`État\u00a0${only.grade}/10`);
  if (typeof only?.batteryHealth === "number") parts.push(`Batterie\u00a0${batteryText(only.batteryHealth, only.batteryHealthMax).replace(/ /g, "\u00a0")}`);
  if (warranties.length === 1 && warranties[0]) parts.push(`Garantie\u00a0${warranties[0]}\u00a0mois`);
  if (stock > 1) parts.push(`${stock} en stock`);
  return parts.join(" · ");
}

// Les paramètres de l'adresse que lit la visionneuse : `couleur` (la couleur montrée ; `apercu` dans les anciens liens) et `etat`
// (neuf ou occasion).
export type ViewerParams = {
  preview?: string | string[];
  couleur?: string | string[];
  etat?: string | string[];
  // La référence d'un exemplaire précis (26/11) : le lien du bouton « Acheter » d'une story Instagram.
  variante?: string | string[];
};

const first = (param: string | string[] | undefined) => (Array.isArray(param) ? param[0] : param);

// L'exemplaire visé par l'adresse (26/11, lien d'une story Instagram) : sa référence, seulement s'il est en stock dans la couleur
// et l'état montrés. Une référence inconnue, épuisée, en brouillon (l'API ne l'envoie pas) ou d'une autre couleur est ignorée.
export function requestedVariant(
  product: ProductDetail,
  colors: ViewerColor[],
  condition: JourneyCondition,
  params: ViewerParams,
): string | null {
  const wanted = first(params.variante);
  const color = colors[startIndex(colors, condition, params)];
  if (!wanted || !color) {
    return null;
  }
  return offerVariants(product, color.name, condition).find((variant) => variant.reference === wanted)?.reference ?? null;
}

// La requête de l'adresse (sans `?`) après un changement : l'état (`etat`) et la couleur montrée (`couleur`). Les autres paramètres
// sont gardés, sauf `variante` : dès que la visionneuse bouge, le lien ne vise plus l'exemplaire de la story.
export function viewerSearch(current: string, colorName: string, condition: JourneyCondition): string {
  const query = new URLSearchParams(current);
  query.delete("apercu");
  query.delete("couleur");
  query.delete("etat");
  query.delete("variante");
  query.set("etat", condition === "new" ? "neuf" : "occasion");
  query.set("couleur", colorName);
  return query.toString();
}

// La variante choisie dans les offres, écrite dans l'adresse (29/11, remarque de Mehdi : copier le lien d'« Occasion 2 » ramenait
// toujours sur « Occasion 1 »). C'est la référence, pas le rang : le rang change avec le stock et les prix, la référence désigne toujours le
// même appareil. Au chargement, `requestedVariant` relit ce paramètre. Les autres paramètres sont gardés.
export function withVariant(current: string, reference: string): string {
  const query = new URLSearchParams(current);
  query.set("variante", reference);
  return query.toString();
}
