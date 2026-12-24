import { DEVICE_KINDS } from "@/config/catalog";
import { ALL_TYPES, filtersHref } from "@/features/accessories/filters";
import type { Category } from "@/types/api";
import type { ShelfArt } from "./ChoiceHelp";
import { NO_NEED, searchQuery } from "./deviceSearch";
import { countLabel } from "./results";

export type CategoryOption = { slug: string; name: string; href: string; count: string; art: ShelfArt };

// Tous les produits d'une catégorie, sans filtre : l'adresse de ses résultats.
const allHref = ({ slug, kind }: Category) =>
  DEVICE_KINDS.includes(kind) ? `/boutique/${slug}?${searchQuery({ ...NO_NEED, condition: "both" })}` : filtersHref(slug, { type: ALL_TYPES });

// Les catégories de la fenêtre des résultats (24/12, demande de Mehdi) : en changer remet les filtres à zéro et reste dans les
// résultats. Prêt côté serveur : la page n'en envoie que le nécessaire.
export const categoryOptions = (categories: Category[]): CategoryOption[] =>
  categories.map((one) => ({
    slug: one.slug,
    name: one.name,
    href: allHref(one),
    count: countLabel(one.kind, one.productCount),
    art: { kind: one.kind, photos: one.photos, fallbackImage: one.fallbackImage },
  }));
