"use client";

import type { Palette } from "@/config/colors";
import { statesOf } from "@/features/shop/cardColors";
import DeviceCard from "@/features/shop/DeviceCard";
import ModelParade from "@/features/shop/ModelParade";
import { isParade } from "@/features/shop/parade";
import { type FoundDevice, type Match, nearestPrice, type Search, searchQuery } from "@/features/shop/deviceSearch";
import ResultList from "@/features/shop/ResultList";
import { countLabel } from "@/features/shop/results";
import { rememberResults } from "@/features/shop/shopMemory";
import { formatPrice } from "@/lib/format";
import type { Category } from "@/types/api";

// Les appareils qui répondent (24/12). Un modèle, une carte (DeviceCard) : double quand on montre le neuf et l'occasion. Pour les
// smartphones, cette carte double est à côté de son modèle, un seul à la fois (ModelParade).
export default function DeviceResults({
  category,
  found,
  all,
  devices,
  search,
  seriesName,
  palette,
  page,
  from,
  onPage,
  onSeries,
}: {
  category: Category;
  found: Match[];
  // Un modèle à la fois : ceux des autres séries aussi (parade.ts).
  all: Match[];
  devices: FoundDevice[];
  search: Search;
  seriesName: (device: Match) => string | undefined;
  palette: Palette;
  page: number;
  // L'adresse de ces résultats : la flèche de retour de la fiche y ramène.
  from: string;
  onPage: (page: number) => void;
  onSeries: (first: Match) => void;
}) {
  const nearest = found.length === 0 ? nearestPrice(devices, search) : null;
  const parade = found.length > 0 && isParade(category.kind, search);
  const open = (href: string) => rememberResults(href, from);
  // `key` : un filtre qui change remet chaque carte sur sa couleur de départ.
  const card = (device: Match) => <DeviceCard key={searchQuery({ ...search, series: null })} device={device} category={category} condition={search.condition} palette={palette} bare={parade} onOpen={open} />;
  if (parade) {
    return (
      <ModelParade title={countLabel(category.kind, found.length)} models={found} all={all} page={page} seriesName={seriesName} onPage={onPage} onSeries={onSeries} onOpen={open}>
        {card}
      </ModelParade>
    );
  }
  return (
    <ResultList
      title={found.length === 0 ? `Rien ${search.budget ? "entre ces prix" : "de ce type"} pour le moment` : countLabel(category.kind, found.length)}
      note={nearest === null ? null : `Le prix le plus proche est à ${formatPrice(nearest)}.`}
      items={found}
      page={page}
      wide={statesOf(search.condition).length > 1}
      onPage={onPage}
    >
      {card}
    </ResultList>
  );
}
