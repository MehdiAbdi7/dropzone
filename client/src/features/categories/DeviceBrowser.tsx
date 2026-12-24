"use client";

import { usePathname } from "next/navigation";
import { useEffect, useMemo } from "react";
import type { Palette } from "@/config/colors";
import type { CategoryOption } from "@/features/shop/categoryOptions";
import ChoiceHelp from "@/features/shop/ChoiceHelp";
import { ALL_SERIES, allDevices, askedSearch, brandOptions, findDevices, nextSearch, type FoundDevice, type Match, type Need, NO_NEED, type Search, searchQuery, seriesOptions, settle } from "@/features/shop/deviceSearch";
import { OTHERS } from "@/features/shop/filterOptions";
import FilterPicker from "@/features/shop/FilterPicker";
import { isParade, placeOf } from "@/features/shop/parade";
import { backToResults } from "@/features/shop/ResultList";
import ResultsIntro from "@/features/shop/ResultsIntro";
import ResultsTitle from "@/features/shop/ResultsTitle";
import ShopLayout from "@/features/shop/ShopLayout";
import type { BrandSeries, Category, ProductCard } from "@/types/api";
import DeviceFilters from "./DeviceFilters";
import DeviceResults from "./DeviceResults";
import { brandSlugFromPath, tabTitle } from "./tiles";

// Hors du composant : le titre de l'onglet est un effet sur le document, pas un état de React.
function setTabTitle(parts: string[]) {
  document.title = tabTitle(document.title, parts);
}

// La page d'une catégorie d'appareils (24/12, idée de Mehdi) : un modèle à la fois (parade.ts), et les filtres à
// côté (deviceSearch.ts). C'est la seule page entre le choix de la catégorie et la fiche d'un appareil.
// Tous les appareils sont déjà là (`GET /series`, lu par la page) : un filtre change ce qu'on voit sur place, sans recharger. Tout vit
// dans l'adresse (`/boutique/smartphones/samsung?etat=neuf`) : un lien copié rouvre la même chose, « précédent » la défait. Une série
// choisie garde les flèches chez elle ; les boutons du bas ouvrent ses voisines.
export default function DeviceBrowser({
  category,
  categories,
  groups,
  others,
  palette,
  need,
  model,
  page: wanted,
}: {
  category: Category;
  // Les catégories de la fenêtre du titre.
  categories: CategoryOption[];
  groups: BrandSeries[];
  // Les produits sans marque.
  others: ProductCard[];
  palette: Palette;
  // Ce que le client cherche, le modèle demandé par un lien et la page, lus dans l'adresse.
  need: Need;
  model: string | null;
  page: number;
}) {
  const pathname = usePathname();
  const devices = useMemo(() => allDevices(groups, others, category.kind), [groups, others, category.kind]);
  // Une marque ou une série sans aucun résultat s'efface.
  // Seuls les smartphones ont des séries qui se suivent : ils arrivent sur la plus récente.
  const newestFirst = category.kind === "phone";
  const has = (one: Search) => findDevices(devices, one).length > 0;
  const search = settle(devices, askedSearch(groups, need, brandSlugFromPath(pathname, category.slug), newestFirst && !model && wanted === 1, has));
  const parade = isParade(search);
  const all = findDevices(devices, { ...search, series: null });
  const found = search.series ? all.filter(({ series }) => series === search.series) : all;
  const page = parade && model ? placeOf(found, model) : wanted;

  const seriesName = (device: FoundDevice) => groups.find((one) => one.brand.slug === device.brand)?.series.find((one) => one.slug === device.series)?.name;
  const brandName = search.brand === OTHERS ? "Autres" : groups.find((one) => one.brand.slug === search.brand)?.brand.name;
  const brands = brandOptions(groups, devices, search);

  // La marque est dans le chemin, le reste derrière.
  function address(next: Search, nextPage = 1) {
    // Sans série sur les smartphones : on l'écrit, sinon la plus récente reviendrait.
    const filters = searchQuery(newestFirst && !next.series ? { ...next, series: ALL_SERIES } : next, nextPage);
    return `/boutique/${category.slug}${next.brand ? `/${next.brand}` : ""}${filters ? `?${filters}` : ""}`;
  }
  function show(next: Search) {
    window.history.pushState(null, "", address(next));
    backToResults();
  }
  // Un filtre change : on repart de la première page ; la marque et la série choisies restent si elles ont de quoi répondre.
  const change = (part: Partial<Search>) => show(nextSearch(groups, devices, search, part, newestFirst));
  // Une page tournée remplace l'adresse : « précédent » défait le dernier filtre, pas chaque page.
  const turn = (next: number, among = search) => window.history.replaceState(null, "", address(among, next));
  // Les boutons du bas choisissent une série, comme son filtre : les flèches restent chez elle. Celle qui était choisie laisse sa place.
  function openSeries(first: Match) {
    const next = { ...search, brand: first.brand, series: first.series };
    if (search.series) turn(1, next);
    else show(next);
  }

  const brandField = <FilterPicker label="Marque" emptyText="Toutes les marques" options={brands} value={search.brand} clearable onChange={(brand) => change({ brand })} />;
  // Le titre de l'onglet suit la marque : la page ne se recharge pas, Next ne le recalcule pas.
  useEffect(() => {
    setTabTitle(brandName ? [brandName, category.name] : [category.name]);
  }, [brandName, category.name]);

  return (
    <div className="container-page space-y-5 py-4">
      <ResultsIntro kind={category.kind} />
      <ShopLayout title={<ResultsTitle current={category} categories={categories} />}>
        {devices.length > 0 ? (
          <>
            <DeviceFilters
              category={category}
              devices={devices}
              search={search}
              series={seriesOptions(groups, devices, search)}
              found={found.length}
              onChange={change}
              onClear={() => show({ ...NO_NEED, brand: search.brand })}
              brandField={brandField}
            />
            <DeviceResults category={category} palette={palette} found={found} all={all} devices={devices} search={search} seriesName={seriesName} chosenSeries={groups.find((one) => one.brand.slug === search.brand)?.series.find((one) => one.slug === search.series)?.name} page={page} from={address(search, page)} onPage={(next) => turn(next)} onSeries={openSeries} onFilter={change} />
          </>
        ) : (
          <p className="card p-6 lg:col-span-2">Aucun appareil de cette catégorie pour le moment.</p>
        )}
      </ShopLayout>
      <ChoiceHelp category={category} />
    </div>
  );
}
