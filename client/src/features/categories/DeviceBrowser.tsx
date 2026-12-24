"use client";

import PageTitle from "@/components/ui/PageTitle";
import RisingSubtitle from "@/features/home/RisingSubtitle";
import { usePathname } from "next/navigation";
import { useEffect, useMemo } from "react";
import type { Palette } from "@/config/colors";
import type { CategoryOption } from "@/features/shop/categoryOptions";
import { allDevices, brandOptions, changeSearch, findDevices, type FoundDevice, isSearching, type Match, type Need, NO_NEED, type Search, searchQuery, seriesOptions, settle } from "@/features/shop/deviceSearch";
import { deviceBrandOptions, OTHERS } from "@/features/shop/filterOptions";
import FilterPicker from "@/features/shop/FilterPicker";
import ModelCard from "@/features/shop/ModelCard";
import { CategoryJourney } from "@/features/shop/ProductJourney";
import ChoiceHelp from "@/features/shop/ChoiceHelp";
import { hasParade, isParade, paradeOf } from "@/features/shop/parade";
import ResultsIntro from "@/features/shop/ResultsIntro";
import ResultsTitle from "@/features/shop/ResultsTitle";
import SeriesCover from "@/features/shop/SeriesCover";
import SeriesStage from "@/features/shop/SeriesStage";
import ShopLayout from "@/features/shop/ShopLayout";
import ProductSlides from "@/features/shop/ProductSlides";
import { backToResults } from "@/features/shop/ResultList";
import { BOUTIQUE_HOME } from "@/features/shop/shopMemory";
import type { BrandSeries, Category, ProductCard } from "@/types/api";
import DeviceFilters from "./DeviceFilters";
import DeviceResults from "./DeviceResults";
import { brandSlugFromPath, pickBrand, tabTitle } from "./tiles";

// Hors du composant : le titre de l'onglet est un effet sur le document, pas un état de React.
function setTabTitle(parts: string[]) {
  document.title = tabTitle(document.title, parts);
}

// La page d'une catégorie d'appareils (refonte du 12/11, décision de Mehdi) : directement les
// affiches des séries, avec la capsule de filtres au-dessus (la recherche et la liste des marques).
// Choisir une marque change les séries sur place, sans recharger : toutes les marques et leurs
// séries sont déjà là (`GET /series` sans
// marque, lu par la page). L'adresse suit (`/boutique/smartphones/samsung`) par
// `history.pushState`, et la marque affichée se relit dans l'adresse (`usePathname`) : un lien
// copié ouvre la bonne marque, et le bouton « précédent » ramène à la marque d'avant.
// « Autres » : les produits de la catégorie sans marque, en grille de modèles.
// Deux façons de chercher (24/12, demande de Mehdi) : sans filtre, la vitrine des séries, pour qui sait ce qu'il cherche ;
// dès qu'un filtre ou un ordre est choisi, les appareils qui répondent, toutes marques ensemble (deviceSearch.ts). La marque est
// le dernier champ : elle affine, elle ne décide plus de ce qu'on voit.
// Les smartphones n'ont plus de vitrine (24/12, idée de Mehdi) : leur page s'ouvre sur un modèle à la fois, série après série
// (parade.ts). Une série choisie dans son champ garde les flèches chez elle ; les boutons du bas mènent à ses voisines.
export default function DeviceBrowser({
  category,
  categories,
  groups,
  others,
  palette,
  need,
  page,
}: {
  category: Category;
  // Les catégories de la fenêtre des résultats.
  categories: CategoryOption[];
  groups: BrandSeries[];
  others: ProductCard[];
  palette: Palette;
  // Ce que le client cherche et la page des résultats (24/12), lus dans l'adresse.
  need: Need;
  page: number;
}) {
  const pathname = usePathname();
  const wanted = brandSlugFromPath(pathname, category.slug);
  const devices = useMemo(() => allDevices(groups, others), [groups, others]);
  // Rien en stock (ou une API pas encore à jour) : pas de recherche possible, la vitrine reste.
  const showcase = !hasParade(category.kind);
  const searching = devices.length > 0 && (!showcase || isSearching(need));
  // La marque et la série de l'adresse ; en recherche, celles qui n'ont pas de résultat s'effacent.
  const asked: Search = { ...need, brand: wanted };
  const search = searching ? settle(devices, asked) : asked;
  const parade = searching && isParade(category.kind, search);
  const all = parade ? paradeOf(findDevices(devices, { ...search, series: null }), devices, search.order) : searching ? findDevices(devices, search) : [];
  const found = parade && search.series ? all.filter(({ series }) => series === search.series) : all;

  // La vitrine : une marque à la fois, la première tant que l'adresse n'en nomme pas.
  const showOthers = !searching && wanted === OTHERS && others.length > 0;
  const group = searching || showOthers ? undefined : pickBrand(groups, wanted);
  const current = searching ? search.brand : showOthers ? OTHERS : (group?.brand.slug ?? null);
  const seriesName = (device: FoundDevice) => groups.find((one) => one.brand.slug === device.brand)?.series.find((one) => one.slug === device.series)?.name;
  const nameOf = (slug: string | null) => (slug === OTHERS ? "Autres" : groups.find((one) => one.brand.slug === slug)?.brand.name);
  const currentName = nameOf(current);
  // Le parcours : une marque n'est « choisie » que si l'adresse la nomme.
  const chosenBrand = wanted && current && currentName ? { name: currentName, slug: current } : null;
  const brands = searching ? brandOptions(groups, devices, search) : deviceBrandOptions(groups, others.length);

  // L'adresse d'une recherche : la marque dans le chemin, le reste derrière. Sans marque, la page de la catégorie.
  function address(next: Search, nextPage = 1) {
    const filters = searchQuery(next, nextPage);
    return `/boutique/${category.slug}${next.brand ? `/${next.brand}` : ""}${filters ? `?${filters}` : ""}`;
  }
  function show(next: Search) {
    window.history.pushState(null, "", address(next));
    backToResults();
  }
  // Un filtre change : on repart de la première page ; la marque et la série choisies restent si elles ont de quoi répondre.
  function change(part: Partial<Search>) {
    const next = changeSearch(search, part);
    show(isSearching(next) ? settle(devices, next) : next);
  }
  // Une page tournée remplace l'adresse : « précédent » défait le dernier filtre, pas chaque page.
  const turn = (next: number, among = search) => window.history.replaceState(null, "", address(among, next));
  // Les boutons du bas : une série choisie laisse sa place à sa voisine, sinon on avance jusqu'à elle.
  const openSeries = (first: Match) => (search.series ? turn(1, { ...search, series: first.series }) : turn(all.indexOf(first) + 1));
  const cleared: Search = { ...NO_NEED, brand: wanted };

  // Le titre de l'onglet suit la marque : la page ne se recharge pas, Next ne le recalcule pas.
  useEffect(() => {
    setTabTitle(currentName ? [currentName, category.name] : [category.name]);
  }, [currentName, category.name]);

  return (
    <div className="container-page py-4 lg:flex lg:flex-1 lg:flex-col">
      {/* Le premier écran : sur téléphone, il descend jusqu'à la barre du bas (series-stage.css) ; l'aide vient après. */}
      <div className="series-view shrink-0 space-y-5" data-results={searching ? "" : undefined}>
      {/* Pas dans les résultats (24/12, demande de Mehdi) : leur grand bloc a le retour et la catégorie. */}
      {searching ? (
        <ResultsIntro kind={category.kind} />
      ) : (
        <>
          <CategoryJourney category={category} brand={chosenBrand} />
          <header className="series-head space-y-1 text-center">
            <PageTitle title={category.name} />
            <RisingSubtitle className="text-ink-muted" text={`${chosenBrand ? "Choisissez votre série" : "Choisissez la marque puis la série"}.`} />
          </header>
        </>
      )}

      {/* Les filtres défilent avec la page (23/12) : seule la barre du parcours reste collée sous l'en-tête, les deux au même
          endroit se chevauchaient. Sauf sur PC, en recherche : ils passent à gauche des produits et les suivent (24/12). Pas de
          recherche ici : la loupe du menu cherche un modèle précis. */}
      <ShopLayout title={searching ? <ResultsTitle current={category} categories={categories} back={showcase ? address(cleared) : BOUTIQUE_HOME} /> : null}>
      <DeviceFilters
        category={category}
        devices={devices}
        search={search}
        searching={searching}
        showcase={showcase}
        series={searching ? seriesOptions(groups, devices, search) : []}
        found={found.length}
        onChange={change}
        onClear={() => show(cleared)}
        // Pas de champ pour une catégorie sans aucune marque : il ouvrirait une liste vide.
        brandField={
          brands.length > 0 ? (
            <FilterPicker label="Marque" emptyText={searching ? "Toutes les marques" : "Marque"} options={brands} value={current} clearable={searching} onChange={(brand) => change({ brand })} />
          ) : null
        }
      />

      {/* Dit aux lecteurs d'écran que la vitrine a changé : l'adresse et les séries changent, sans rechargement. */}
      <p role="status" className="sr-only">
        {showOthers ? `Autres : ${others.length} modèles` : group ? `${group.brand.name} : ${group.series.length} séries` : ""}
      </p>

      {searching ? (
        <DeviceResults category={category} palette={palette} found={found} all={all} devices={devices} search={search} seriesName={seriesName} page={page} from={address(search, page)} onPage={(next) => turn(next)} onSeries={openSeries} />
      ) : showOthers ? (
        <div className="shop-results">
          <ProductSlides items={others} page={page} onPage={(next) => turn(next)}>
            {(product) => <ModelCard product={product} sizes="(min-width: 768px) 280px, 50vw" />}
          </ProductSlides>
        </div>
      ) : group ? (
        <SeriesStage
          key={group.brand.slug}
          label="Séries"
          series={group.series.map((one) => ({
            ...one,
            chips: one.models,
            cover: (sizes, priority) => <SeriesCover series={one} palette={palette} sizes={sizes} priority={priority} />,
            hasCover: Boolean(one.coverUrl),
          }))}
          hrefOf={(slug) => `/boutique/${category.slug}/${group.brand.slug}/${slug}`}
        />
      ) : (
        <p className="card p-6">Aucun appareil de cette catégorie pour le moment.</p>
      )}
      </ShopLayout>
      </div>
      <ChoiceHelp category={category} />
    </div>
  );
}
