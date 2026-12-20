import { ALL, selectionHref, type Selection } from "@/features/admin/rayons/selection";

// L'adresse d'une étape de la Vitrine : les mêmes paramètres que le Stock (categorie, marque, serie, fabricant).
export function vitrineHref(selection: Partial<Selection>): string {
  return selectionHref({ ...ALL, ...selection }).replace("/admin/produits", "/admin/vitrine");
}

// La fiche d'un produit, avec l'étape à retrouver au retour.
export const ficheHref = (id: number, here: string) => `/admin/produits/${id}?retour=${encodeURIComponent(here)}`;
