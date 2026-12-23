"use client";

import { useRef, useState } from "react";
import { CloseIcon } from "@/components/ui/icons";
import PageTitle from "@/components/ui/PageTitle";
import ChoiceHelp, { type ShelfArt } from "@/features/shop/ChoiceHelp";
import { accessoryMakerOptions, accessoryTypeOptions } from "@/features/shop/filterOptions";
import FilterPicker from "@/features/shop/FilterPicker";
import { accessoryJourney } from "@/features/shop/journey";
import JourneyBar from "@/features/shop/JourneyBar";
import SeriesStage from "@/features/shop/SeriesStage";
import type { AccessoryCatalog } from "@/types/api";
import AccessoryCard from "./AccessoryCard";
import AccessoryDialog from "./AccessoryDialog";
import { type AccessoryFilters, filtersHref, readFilters, SORT_OPTIONS, sortProducts, typeTiles, visibleProducts } from "./filters";
import TypeCover from "./TypeCover";

const articles = (count: number) => `${count} article${count > 1 ? "s" : ""}`;

// La page d'une catégorie d'accessoires : d'abord les types dans la même vitrine que les séries (23/12, demande de Mehdi),
// puis la liste du type avec ses filtres et une fenêtre d'achat par carte.
// Les filtres sont dans l'adresse (`?type=coques&marque=samsung`) : un lien copié rouvre le même
// filtre. Un clic change l'adresse par `history.pushState`, sans recharger ; les paramètres reçus
// (AccessoryFromAddress) suivent, donc le bouton « précédent » ramène au filtre d'avant.
export default function AccessoryBrowser({
  catalog,
  shelf,
  search,
}: {
  catalog: AccessoryCatalog;
  // Le rayon, pour le bloc d'aide sous la liste.
  shelf: ShelfArt;
  search: Parameters<typeof readFilters>[0];
}) {
  const filters = readFilters(search, catalog);
  const [open, setOpen] = useState<string | null>(null);
  const makerOptions = accessoryMakerOptions(catalog, filters.type);
  // Le tri ne va pas dans l'adresse : il sert le temps de la visite.
  const [sort, setSort] = useState<string | null>(null);
  const products = sortProducts(visibleProducts(catalog, filters), sort);
  const types = catalog.types.filter((type) => !filters.type || type.slug === filters.type);
  const tiles = typeTiles(catalog);
  // Un seul type : une tuile unique serait un clic pour rien, sa liste s'affiche directement.
  const choosing = !filters.type && tiles.length > 1;
  const chosen = catalog.types.find((type) => type.slug === filters.type);
  const go = (next: AccessoryFilters) => window.history.pushState(null, "", filtersHref(catalog.category.slug, next));
  const capsuleRef = useRef<HTMLDivElement>(null);
  const steps = accessoryJourney({ name: catalog.category.name, slug: catalog.category.slug }, chosen ?? null, tiles.length);
  const typeChoices = tiles.map((tile) => ({
    label: tile.name,
    detail: articles(tile.count),
    href: filtersHref(catalog.category.slug, { type: tile.slug, maker: null }),
    selected: tile.slug === filters.type,
  }));

  // « Effacer » disparaît au clic : sans rendre le focus au premier bouton (« Type »), un clavier ou
  // un lecteur d'écran perdait sa place. Il remonte aussi en haut, comme un choix dans une liste.
  function clear() {
    go({ type: null, maker: null });
    setSort(null);
    capsuleRef.current?.querySelector<HTMLElement>(".filter-trigger")?.focus();
    window.scrollTo({ top: 0 });
  }

  return (
    // `accessories-light` : sur téléphone, moins d'effets à dessiner (19/12, coupures au défilement rapide), voir utilities.css.
    <div className="accessories-light relative lg:flex lg:flex-1 lg:flex-col">
      <div className="container-page py-4 lg:flex lg:flex-1 lg:flex-col">
        <div className="series-view shrink-0 space-y-5">
        <JourneyBar
          steps={steps}
          current={choosing ? "type" : "article"}
          themed
          context={{ category: catalog.category.slug, brand: null, series: null, product: null }}
          staticChoices={{ type: typeChoices }}
        />
        {/* Le même en-tête que les pages d'appareils (DeviceBrowser). */}
        <header className="series-head space-y-1 text-center">
          <PageTitle title={catalog.category.name} />
          <p className="text-ink-muted">{choosing ? "Choisissez un type." : "Filtrez, puis choisissez votre accessoire."}</p>
        </header>

        {choosing ? (
          <SeriesStage
            label="Types d'accessoires"
            series={tiles.map((tile) => ({
              slug: tile.slug,
              name: tile.name,
              soldOut: false,
              count: articles(tile.count),
              chips: [articles(tile.count)],
              cover: (sizes, priority) => <TypeCover tile={tile} sizes={sizes} priority={priority} />,
              hasCover: Boolean(tile.coverUrl),
            }))}
            hrefOf={(type) => filtersHref(catalog.category.slug, { type, maker: null })}
          />
        ) : (
          <>
            {/* Les filtres défilent avec la page : seule la barre du parcours reste collée en haut (23/12). */}
            <div ref={capsuleRef} className="filter-capsule relative z-10 max-sm:*:first:!basis-full sm:mx-auto sm:w-fit">
            <FilterPicker
              label="Type"
              emptyText="Type"
              options={accessoryTypeOptions(catalog)}
              value={filters.type}
              onChange={(type) => go({ type, maker: null })}
            />
              {makerOptions.length > 0 ? (
                <FilterPicker
                  label="Marque"
                  emptyText="Toutes"
                  options={makerOptions}
                  value={filters.maker}
                  onChange={(maker) => go({ type: filters.type, maker })}
                />
              ) : null}
              <FilterPicker label="Trier" emptyText="Notre ordre" options={SORT_OPTIONS} value={sort} onChange={setSort} />
            {filters.type || sort ? (
              <button type="button" onClick={clear} aria-label="Effacer les filtres" className="icon-btn shrink-0 text-blue-ink">
                <CloseIcon size={18} />
              </button>
            ) : null}
            </div>

            <p role="status" className="text-center text-sm font-semibold text-ink-muted">
              <span className="font-display text-blue-ink tabular-nums">{products.length}</span> accessoire{products.length > 1 ? "s" : ""}
            </p>

            {types.map((type) => {
              const list = products.filter((product) => product.type === type.slug);
              return (
                <section key={type.slug} aria-labelledby={`type-${type.slug}`} className="space-y-3">
                  <div className="flex items-center gap-3">
                    <h2 id={`type-${type.slug}`} className="text-xl">
                      {type.name}
                    </h2>
                    <span className="rule-gradient w-10" aria-hidden="true" />
                  </div>
                  {list.length === 0 ? (
                    <p className="text-ink-muted">Rien dans cette marque.</p>
                  ) : (
                    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                      {list.map((item) => (
                        <li key={item.slug} className="flex">
                          <AccessoryCard item={item} onOpen={() => setOpen(item.slug)} />
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </>
        )}

        </div>
        <ChoiceHelp category={shelf} />
        <AccessoryDialog slug={open} onClose={() => setOpen(null)} />
      </div>
    </div>
  );
}
