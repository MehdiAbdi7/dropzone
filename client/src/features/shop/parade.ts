// Un modèle à la fois (24/12, idée de Mehdi : « chaque modèle aura son propre moment de gloire »). Les flèches passent d'un modèle à
// l'autre, dans l'ordre du tri ; les boutons du bas ouvrent une série. La place dans le défilé est la page de l'adresse : `?page=3`, le
// troisième modèle. Sans React.
import type { FoundDevice, Match, Search } from "./deviceSearch";

// Le neuf et l'occasion ensemble : la carte est double, il y a la place d'un modèle. Un seul état choisi : les cartes, 4 par 4.
export const isParade = ({ condition }: Pick<Search, "condition">) => condition === null;

// La place d'un modèle demandé par un lien (`?modele=iphone-15-plus`, links.ts). Écarté par un filtre, ou inconnu : le premier.
export const placeOf = (models: Pick<Match, "slug">[], slug: string) => Math.max(models.findIndex((model) => model.slug === slug), 0) + 1;

type Place = Pick<FoundDevice, "brand" | "series">;
const sameSeries = (a: Place, b: Place) => a.brand === b.brand && a.series === b.series;

// Les séries d'à côté, chacune par son premier modèle (`null` : il n'y en a pas). Elles se suivent dans l'ordre où le tri les fait
// apparaître : en prix décroissant, celle qui a l'appareil le plus cher d'abord.
export function seriesAround(models: Match[], here: Match): { before: Match | null; after: Match | null } {
  const firsts = models.filter((device, index) => models.findIndex((other) => sameSeries(other, device)) === index);
  const at = firsts.findIndex((device) => sameSeries(device, here));
  return { before: firsts[at - 1] ?? null, after: firsts[at + 1] ?? null };
}
