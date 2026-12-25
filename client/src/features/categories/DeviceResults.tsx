"use client";

import type { Palette } from "@/config/colors";
import DeviceCard from "@/features/shop/DeviceCard";
import EmptySeries from "@/features/shop/EmptySeries";
import ModelParade from "@/features/shop/ModelParade";
import { tierOf } from "@/features/shop/modelTier";
import { isParade } from "@/features/shop/parade";
import { emptySeriesTitle, type FoundDevice, type Match, nearestPrice, type Search, searchQuery } from "@/features/shop/deviceSearch";
import ResultList from "@/features/shop/ResultList";
import { usePhotosAhead } from "@/features/shop/photosAhead";
import { countLabel, pagesOf } from "@/features/shop/results";
import { rememberResults } from "@/features/shop/shopMemory";
import { usePerPage } from "@/features/shop/usePerPage";
import { formatPrice } from "@/lib/format";
import type { Category } from "@/types/api";

// Les appareils qui répondent (24/12) : un modèle à la fois, sa carte neuf et occasion à côté de lui (ModelParade). Un seul état
// choisi : les cartes simples, page par page.
export default function DeviceResults({
  category,
  found,
  all,
  devices,
  search,
  seriesName,
  chosenSeries,
  palette,
  page,
  from,
  onPage,
  onSeries,
  onFilter,
}: {
  category: Category;
  found: Match[];
  // Un modèle à la fois : ceux des autres séries aussi (parade.ts).
  all: Match[];
  devices: FoundDevice[];
  search: Search;
  seriesName: (device: Match) => string | undefined;
  // Le nom de la série choisie.
  chosenSeries?: string;
  palette: Palette;
  page: number;
  // L'adresse de ces résultats : la flèche de retour de la fiche y ramène.
  from: string;
  onPage: (page: number) => void;
  onSeries: (first: Match) => void;
  onFilter: (part: Partial<Search>) => void;
}) {
  // Le prix le plus proche, dans la série choisie quand il y en a une.
  const nearest = found.length === 0 ? nearestPrice(chosenSeries ? devices.filter((device) => device.series === search.series) : devices, search) : null;
  const parade = found.length > 0 && isParade(search);
  // Les couleurs de ce qu'on voit, prêtes avant le clic : un modèle, ou les cartes de la page.
  const perPage = usePerPage();
  const size = parade ? 1 : perPage;
  const shown = pagesOf(found.length, page, size).page;
  usePhotosAhead(found.slice((shown - 1) * size, shown * size));
  const open = (href: string) => rememberResults(href, from);
  // `key` : un filtre qui change remet chaque carte sur sa couleur de départ.
  const card = (device: Match) => <DeviceCard key={searchQuery({ ...search, series: null })} device={device} category={category} condition={search.condition} palette={palette} onOpen={open} />;
  if (chosenSeries && found.length === 0) {
    const models = devices.filter((device) => device.brand === search.brand && device.series === search.series);
    const best = models.toSorted((a, b) => tierOf(b.name) - tierOf(a.name)).find((device) => device.image);
    return (
      <EmptySeries
        {...emptySeriesTitle(search, chosenSeries)}
        note={nearest === null ? null : `Le prix le plus proche est à ${formatPrice(nearest)}.`}
        image={best?.image ?? null}
        onSeries={() => onFilter({ condition: null, budget: null, usage: null })}
        onOthers={() => onFilter({ series: null })}
      />
    );
  }
  if (parade) {
    return (
      <ModelParade title={countLabel(category.kind, found.length)} models={found} all={all} page={page} seriesName={seriesName} onPage={onPage} onSeries={onSeries}>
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
      onPage={onPage}
    >
      {card}
    </ResultList>
  );
}
