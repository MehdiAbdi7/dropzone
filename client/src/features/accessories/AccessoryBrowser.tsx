"use client";

import { useState } from "react";
import PageTitle from "@/components/ui/PageTitle";
import type { Budget } from "@/features/shop/budget";
import BudgetPicker from "@/features/shop/BudgetPicker";
import type { CategoryOption } from "@/features/shop/categoryOptions";
import ChoiceHelp, { type ShelfArt } from "@/features/shop/ChoiceHelp";
import ResultsIntro from "@/features/shop/ResultsIntro";
import ResultsTitle from "@/features/shop/ResultsTitle";
import FilterPanel from "@/features/shop/FilterPanel";
import FilterPicker from "@/features/shop/FilterPicker";
import { accessoryJourney } from "@/features/shop/journey";
import JourneyBar from "@/features/shop/JourneyBar";
import OrderFilter from "@/features/shop/OrderFilter";
import ResultList, { backToResults } from "@/features/shop/ResultList";
import { countLabel, pageFrom } from "@/features/shop/results";
import SeriesStage from "@/features/shop/SeriesStage";
import ShopLayout from "@/features/shop/ShopLayout";
import { formatPrice } from "@/lib/format";
import type { AccessoryCatalog } from "@/types/api";
import AccessoryCard from "./AccessoryCard";
import AccessoryDialog from "./AccessoryDialog";
import { type AccessoryFilters, appliedFilters, changeFilters, filtersHref, findAccessories, isSearching, keptMaker, makerOptions, nearestPrice, NO_FILTER, readFilters, typeOptions, typeTiles } from "./filters";
import TypeCover from "./TypeCover";

const articles = (count: number) => `${count} article${count > 1 ? "s" : ""}`;
const count = (many: number) => countLabel("accessory", many);

// Les fourchettes toutes prêtes, à l'échelle d'un accessoire.
const BUDGETS: Budget[] = [
  { min: null, max: 2_000 },
  { min: 2_000, max: 5_000 },
  { min: 5_000, max: 10_000 },
  { min: 10_000, max: null },
];

// La page d'une catégorie d'accessoires, le même système que les appareils (24/12, demande de Mehdi) : sans filtre, les types dans la
// même vitrine que les séries (23/12) ; dès qu'un type, une marque, un budget ou un ordre est choisi, les accessoires qui
// répondent, chacun avec sa fenêtre d'achat.
// Les filtres sont dans l'adresse (`?type=coques&marque=samsung`). Un clic la change par `history.pushState`, sans recharger ; les
// paramètres reçus (AccessoryFromAddress) suivent, donc « précédent » ramène au filtre d'avant.
export default function AccessoryBrowser({
  catalog,
  categories,
  shelf,
  address,
}: {
  catalog: AccessoryCatalog;
  // Les catégories de la fenêtre des résultats.
  categories: CategoryOption[];
  // Le rayon, pour le bloc d'aide sous la liste.
  shelf: ShelfArt;
  address: URLSearchParams;
}) {
  const { category } = catalog;
  const [open, setOpen] = useState<string | null>(null);
  const filters = readFilters(address, catalog);
  const applied = appliedFilters(catalog, filters);
  const tiles = typeTiles(catalog);
  // Un seul type : une tuile unique serait un clic pour rien, sa liste s'affiche directement.
  const searching = tiles.length < 2 || isSearching(filters);
  const found = searching ? findAccessories(catalog, filters) : [];
  const nearest = searching && found.length === 0 ? nearestPrice(catalog, filters) : null;
  const makers = makerOptions(catalog, filters);
  const chosen = catalog.types.find((type) => type.slug === filters.type);

  function show(next: AccessoryFilters) {
    window.history.pushState(null, "", filtersHref(category.slug, next));
    backToResults();
  }
  // Un filtre change : on repart de la première page, et la marque choisie reste si elle a de quoi répondre.
  const change = (part: Partial<AccessoryFilters>) => show(keptMaker(catalog, changeFilters(filters, part)));

  const typeField = <FilterPicker label="Type" emptyText="Tous les types" options={typeOptions(catalog, filters)} value={searching ? (chosen?.slug ?? null) : undefined} clearable onChange={(type) => change({ type })} />;

  return (
    // `accessories-light` : sur téléphone, moins d'effets à dessiner (19/12, coupures au défilement rapide), voir utilities.css.
    <div className="accessories-light relative lg:flex lg:flex-1 lg:flex-col">
      <div className="container-page py-4 lg:flex lg:flex-1 lg:flex-col">
        <div className="series-view shrink-0 space-y-5" data-results={searching ? "" : undefined}>
          {/* Pas dans les résultats, comme pour les appareils (DeviceBrowser). */}
          {searching ? (
            <ResultsIntro kind={shelf.kind} />
          ) : (
            <>
              <JourneyBar steps={accessoryJourney(category)} current="type" themed context={{ category: category.slug, brand: null, series: null, product: null }} staticChoices={{}} />
              {/* Le même en-tête que les pages d'appareils (DeviceBrowser). */}
              <header className="series-head space-y-1 text-center">
                <PageTitle title={category.name} />
                <p className="text-ink-muted">Choisissez un type.</p>
              </header>
            </>
          )}

          <ShopLayout
            title={
              // Un seul type : pas de vitrine où revenir.
              searching ? <ResultsTitle current={category} categories={categories} back={tiles.length > 1 ? filtersHref(category.slug, NO_FILTER) : "/boutique"} /> : null
            }
          >
            <FilterPanel
              searching={searching}
              applied={applied.map(({ label, without }) => ({ label, remove: () => change(without) }))}
              outside={typeField}
              action={searching ? `Voir ${count(found.length)}` : "Voir les types"}
              onClear={searching && (tiles.length > 1 || applied.length > 0) ? () => show(NO_FILTER) : null}
            >
              {(inWindow) => (
                <>
                  {inWindow ? null : typeField}
                  {makers.length > 0 ? (
                    <FilterPicker label="Marque" emptyText="Toutes les marques" mobileEmptyText="Toutes les marques" options={makers} value={filters.maker} clearable onChange={(maker) => change({ maker })} />
                  ) : null}
                  <BudgetPicker presets={BUDGETS} value={filters.budget} count={(budget) => findAccessories(catalog, keptMaker(catalog, { ...filters, budget })).length} clearable onApply={(budget) => change({ budget })} />
                  <OrderFilter order={filters.order} searching={searching} found={found.length} inWindow={inWindow} onChange={(order) => change({ order })} />
                </>
              )}
            </FilterPanel>

            {searching ? (
              <ResultList
                title={found.length === 0 ? "Rien entre ces prix pour le moment" : count(found.length)}
                note={nearest === null ? null : `Le prix le plus proche est à ${formatPrice(nearest)}.`}
                items={found}
                page={pageFrom(address.get("page"))}
                // Une page tournée remplace l'adresse : « précédent » défait le dernier filtre, pas chaque page.
                onPage={(page) => window.history.replaceState(null, "", filtersHref(category.slug, filters, page))}
              >
                {(item) => <AccessoryCard item={item} category={category} onOpen={() => setOpen(item.slug)} />}
              </ResultList>
            ) : (
              <SeriesStage
                label="Types d'accessoires"
                series={tiles.map((tile) => ({
                  slug: tile.slug,
                  name: tile.name,
                  soldOut: false,
                  chips: [articles(tile.count)],
                  cover: (sizes, priority) => <TypeCover tile={tile} sizes={sizes} priority={priority} />,
                  hasCover: Boolean(tile.coverUrl),
                }))}
                hrefOf={(type) => filtersHref(category.slug, { type })}
              />
            )}
          </ShopLayout>
        </div>
        <ChoiceHelp category={shelf} />
        <AccessoryDialog slug={open} onClose={() => setOpen(null)} />
      </div>
    </div>
  );
}
