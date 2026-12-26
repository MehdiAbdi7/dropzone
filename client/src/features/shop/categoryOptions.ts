import type { Category } from "@/types/api";
import type { ShelfArt } from "./ChoiceHelp";
import { shelfHref } from "./links";
import { countLabel } from "./results";

// `deals` : les siennes en occasion, s'il y en a.
export type CategoryOption = { slug: string; name: string; href: string; count: string; art: ShelfArt; deals?: { href: string; count: string } };

// Les catégories de la fenêtre du titre (24/12, demande de Mehdi) : en changer remet les filtres à zéro, sauf « Occasion » (26/12) : on
// passe des smartphones aux PC sans perdre ce qu'on est venu chercher. Prêt côté serveur : la page n'en envoie que le nécessaire.
export const categoryOptions = (categories: Category[], deals: Category[] = []): CategoryOption[] =>
  categories.map((one) => ({
    slug: one.slug,
    name: one.name,
    href: shelfHref(one.slug),
    count: countLabel(one.kind, one.productCount),
    art: { kind: one.kind, photos: one.photos, fallbackImage: one.fallbackImage },
    ...deals
      .filter(({ slug }) => slug === one.slug)
      .map(({ slug, kind, productCount }) => ({ deals: { href: shelfHref(slug, undefined, "refurbished"), count: countLabel(kind, productCount) } }))[0],
  }));
