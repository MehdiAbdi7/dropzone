"use client";

import { useRef, useState } from "react";
import { CloseIcon, SearchIcon } from "@/components/ui/icons";
import ChoiceHelp, { type ShelfArt } from "@/features/shop/ChoiceHelp";
import { CAPSULE_WRAP } from "@/features/shop/capsule";
import { accessoryMakerOptions, accessoryTypeOptions } from "@/features/shop/filterOptions";
import FilterPicker from "@/features/shop/FilterPicker";
import { accessoryJourney } from "@/features/shop/journey";
import JourneyBar from "@/features/shop/JourneyBar";
import type { AccessoryCatalog } from "@/types/api";
import AccessoryCard from "./AccessoryCard";
import AccessoryDialog from "./AccessoryDialog";
import { type AccessoryFilters, filtersHref, readFilters, searchProducts, SORT_OPTIONS, sortProducts, typeTiles, visibleProducts } from "./filters";
import TypeTile from "./TypeTile";

// La page d'une catégorie d'accessoires : d'abord une tuile par type (18/12, demande de Mehdi : trop d'articles pour tout
// montrer), puis la liste du type avec ses filtres et une fenêtre d'achat par carte. Une recherche cherche dans tous les types.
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
  // La recherche et le tri ne vont pas dans l'adresse : ils servent le temps de la visite.
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<string | null>(null);
  const products = sortProducts(searchProducts(visibleProducts(catalog, filters), query), sort);
  const searching = query.trim() !== "";
  // Pendant une recherche, un type sans résultat disparaît : une page de titres vides ne dirait rien.
  const types = catalog.types.filter(
    (type) => (!filters.type || type.slug === filters.type) && (!searching || products.some((product) => product.type === type.slug)),
  );
  const tiles = typeTiles(catalog);
  // Un seul type : une tuile unique serait un clic pour rien, sa liste s'affiche directement.
  const choosing = !filters.type && !searching && tiles.length > 1;
  const chosen = catalog.types.find((type) => type.slug === filters.type);
  const go = (next: AccessoryFilters) => window.history.pushState(null, "", filtersHref(catalog.category.slug, next));
  const capsuleRef = useRef<HTMLDivElement>(null);
  const steps = accessoryJourney({ name: catalog.category.name, slug: catalog.category.slug }, chosen ?? null, tiles.length);
  const typeChoices = tiles.map((tile) => ({
    label: tile.name,
    detail: `${tile.count} article${tile.count > 1 ? "s" : ""}`,
    href: filtersHref(catalog.category.slug, { type: tile.slug, maker: null }),
    selected: tile.slug === filters.type,
  }));

  // « Effacer » disparaît au clic : sans rendre le focus au premier bouton (« Type »), un clavier ou
  // un lecteur d'écran perdait sa place. Il remonte aussi en haut, comme un choix dans une liste.
  function clear() {
    go({ type: null, maker: null });
    setQuery("");
    setSort(null);
    capsuleRef.current?.querySelector<HTMLElement>(".filter-trigger")?.focus();
    window.scrollTo({ top: 0 });
  }

  return (
    // `accessories-light` : sur téléphone, moins d'effets à dessiner (19/12, coupures au défilement rapide), voir utilities.css.
    <div className="accessories-light relative lg:flex lg:flex-1 lg:flex-col">
      <div className="container-page space-y-5 py-4 lg:flex lg:flex-1 lg:flex-col">
        <JourneyBar
          steps={steps}
          current={choosing ? "type" : "article"}
          themed
          context={{ category: catalog.category.slug, brand: null, series: null, product: null }}
          staticChoices={{ type: typeChoices }}
        />
        {/* Le même en-tête que les pages d'appareils (DeviceBrowser). */}
        <header className="space-y-1">
          <h1 className="text-3xl">{catalog.category.name}</h1>
          <p className="text-ink-muted">{choosing ? "Choisissez un type, ou cherchez votre article." : "Filtrez, puis choisissez votre accessoire."}</p>
        </header>

        {/* La capsule (25/11, demande de Mehdi) : la recherche et deux listes, collées sous l'en-tête
            au défilement. Remplace les rangées de puces, qui disparaissaient sous l'en-tête. */}
        <div className={CAPSULE_WRAP}>
          <div ref={capsuleRef} className="filter-capsule">
            <label className="filter-search max-sm:basis-full">
              <SearchIcon size={18} className="shrink-0 text-blue-ink" />
              <input
                type="search"
                autoComplete="off"
                maxLength={60}
                aria-label="Chercher un accessoire"
                placeholder="Chercher un accessoire…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            {/* « Type » reste là dès le choix du type, comme « Marque » sur les pages d'appareils. */}
            <FilterPicker
              label="Type"
              emptyText="Type"
              options={accessoryTypeOptions(catalog)}
              value={filters.type}
              onChange={(type) => go({ type, maker: null })}
            />
            {choosing ? null : (
              <>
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
              </>
            )}
            {filters.type || searching || sort ? (
              <button type="button" onClick={clear} aria-label="Effacer les filtres" className="icon-btn shrink-0 text-blue-ink">
                <CloseIcon size={18} />
              </button>
            ) : null}
          </div>
        </div>

        {choosing ? (
          <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {tiles.map((tile) => (
              <li key={tile.slug}>
                <TypeTile tile={tile} href={filtersHref(catalog.category.slug, { type: tile.slug, maker: null })} />
              </li>
            ))}
          </ul>
        ) : (
          <>
            <p role="status" className="text-center text-sm font-semibold text-ink-muted">
              <span className="font-display text-blue-ink tabular-nums">{products.length}</span> accessoire{products.length > 1 ? "s" : ""}
            </p>

            {products.length === 0 && searching ? <p className="card p-6 text-center text-ink-muted">Aucun accessoire pour « {query.trim()} ».</p> : null}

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

        <ChoiceHelp category={shelf} />
        <AccessoryDialog slug={open} onClose={() => setOpen(null)} />
      </div>
    </div>
  );
}
