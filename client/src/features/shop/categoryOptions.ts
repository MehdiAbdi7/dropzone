import type { Category } from "@/types/api";
import type { ShelfArt } from "./ChoiceHelp";
import { countLabel } from "./results";

export type CategoryOption = { slug: string; name: string; href: string; count: string; art: ShelfArt };

// Les catégories de la fenêtre du titre (24/12, demande de Mehdi) : en changer remet les filtres à zéro. Prêt côté serveur : la page
// n'en envoie que le nécessaire.
export const categoryOptions = (categories: Category[]): CategoryOption[] =>
  categories.map((one) => ({
    slug: one.slug,
    name: one.name,
    href: `/boutique/${one.slug}`,
    count: countLabel(one.kind, one.productCount),
    art: { kind: one.kind, photos: one.photos, fallbackImage: one.fallbackImage },
  }));
