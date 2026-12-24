// Les liens de la Boutique (24/12, demande de Mehdi). Il n'y a que trois pages : le choix de la catégorie, la page de la catégorie
// (les modèles un à la fois) et la fiche d'un appareil. Un lien vers un modèle ou une série ouvre donc la page de sa catégorie dessus.
import type { JourneyCondition } from "./journey";

// L'état dans l'adresse (`?etat=neuf`), le même mot partout.
export const STATE_STEPS: Record<JourneyCondition, "neuf" | "occasion"> = { new: "neuf", refurbished: "occasion" };

export const modelHref = (category: string, slug: string) => `/boutique/${category}?modele=${slug}`;
export const seriesHref = (category: string, brand: string, series: string) => `/boutique/${category}/${brand}?serie=${series}`;

// La fiche d'un appareil, dans un état ; sur une couleur, si elle est donnée.
export const deviceHref = (slug: string, condition: JourneyCondition, color?: string | null) =>
  `/produits/${slug}/couleurs?etat=${STATE_STEPS[condition]}${color ? `&couleur=${encodeURIComponent(color)}` : ""}`;
