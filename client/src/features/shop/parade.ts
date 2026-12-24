// Un modèle à la fois (24/12, idée de Mehdi : « chaque modèle aura son propre moment de gloire »). Les flèches passent d'un modèle à
// l'autre, les boutons du bas d'une série à l'autre. La place dans le défilé est la page de l'adresse : `?page=3`, le troisième modèle.
// Sans React.
import type { ProductKind } from "@/types/api";
import { statesOf } from "./cardColors";
import type { FoundDevice, Match, Search } from "./deviceSearch";
import { isStartOrder, type Order } from "./results";

// Les rayons qui n'ont plus de vitrine d'affiches : leur page s'ouvre sur le premier modèle.
const PARADE_KINDS: ProductKind[] = ["phone"];
export const hasParade = (kind: ProductKind) => PARADE_KINDS.includes(kind);

// Le neuf et l'occasion ensemble : la carte est double, il y a la place d'un modèle. Un seul état choisi : les cartes, 4 par 4.
export const isParade = (kind: ProductKind, { condition }: Pick<Search, "condition">) => hasParade(kind) && statesOf(condition).length > 1;

type Place = Pick<FoundDevice, "brand" | "series">;
const sameSeries = (a: Place, b: Place) => a.brand === b.brand && a.series === b.series;

// Les modèles, série par série. Leur ordre dans la série est celui du tri. Sans tri choisi, les séries gardent l'ordre du Catalogue
// (la plus récente d'abord) ; sinon elles suivent aussi le tri : « Prix croissant » commence par la série la moins chère.
export function paradeOf(found: Match[], devices: FoundDevice[], order: Order | null): Match[] {
  const seriesOrder: Place[] = isStartOrder(order) ? devices : found;
  const series = seriesOrder.filter((one, index) => seriesOrder.findIndex((other) => sameSeries(other, one)) === index);
  return series.flatMap((one) => found.filter((device) => sameSeries(device, one)));
}

// Les modèles de la série où l'on est, et le premier de la série d'avant et de celle d'après (`null` : il n'y en a pas).
export function seriesAround(models: Match[], here: Match): { own: Match[]; before: Match | null; after: Match | null } {
  const own = models.filter((device) => sameSeries(device, here));
  const start = models.indexOf(own[0]);
  const previous = models[start - 1];
  return {
    own,
    before: models.find((device) => previous && sameSeries(device, previous)) ?? null,
    after: models[start + own.length] ?? null,
  };
}
