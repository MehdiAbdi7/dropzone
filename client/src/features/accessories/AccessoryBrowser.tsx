"use client";

import { useState } from "react";
import type { Budget } from "@/features/shop/budget";
import BudgetPicker from "@/features/shop/BudgetPicker";
import type { CategoryOption } from "@/features/shop/categoryOptions";
import ChoiceHelp, { type ShelfArt } from "@/features/shop/ChoiceHelp";
import ResultsIntro from "@/features/shop/ResultsIntro";
import ResultsTitle from "@/features/shop/ResultsTitle";
import FilterPanel from "@/features/shop/FilterPanel";
import FilterPicker from "@/features/shop/FilterPicker";
import OrderFilter from "@/features/shop/OrderFilter";
import ResultList, { backToResults } from "@/features/shop/ResultList";
import { countLabel, pageFrom } from "@/features/shop/results";
import ShopLayout from "@/features/shop/ShopLayout";
import { formatPrice } from "@/lib/format";
import type { AccessoryCatalog } from "@/types/api";
import AccessoryCard from "./AccessoryCard";
import AccessoryDialog from "./AccessoryDialog";
import { type AccessoryFilters, appliedFilters, filtersHref, findAccessories, keptMaker, makerOptions, nearestPrice, NO_FILTER, readFilters, typeOptions } from "./filters";

const count = (many: number) => countLabel("accessory", many);

// Les fourchettes toutes prêtes, à l'échelle d'un accessoire.
const BUDGETS: Budget[] = [
  { min: null, max: 2_000 },
  { min: 2_000, max: 5_000 },
  { min: 5_000, max: 10_000 },
  { min: 10_000, max: null },
];

// La page d'une catégorie d'accessoires, le même bloc que les appareils (24/12, demande de Mehdi) : les filtres (type, marque, budget,
// tri) et les accessoires qui répondent, chacun avec sa fenêtre d'achat.
// Les filtres sont dans l'adresse (`?type=coques&marque=samsung`). Un clic la change par `history.pushState`, sans recharger ; les
// paramètres reçus (AccessoryFromAddress) suivent, donc « précédent » ramène au filtre d'avant.
export default function AccessoryBrowser({
  catalog,
  categories,
  shelf,
  address,
}: {
  catalog: AccessoryCatalog;
  // Les catégories de la fenêtre du titre.
  categories: CategoryOption[];
  // Le rayon, pour le bloc d'aide sous la liste.
  shelf: ShelfArt;
  address: URLSearchParams;
}) {
  const { category } = catalog;
  const [open, setOpen] = useState<string | null>(null);
  const filters = readFilters(address, catalog);
  const applied = appliedFilters(catalog, filters);
  const found = findAccessories(catalog, filters);
  const nearest = found.length === 0 ? nearestPrice(catalog, filters) : null;
  const makers = makerOptions(catalog, filters);

  function show(next: AccessoryFilters) {
    window.history.pushState(null, "", filtersHref(category.slug, next));
    backToResults();
  }
  // Un filtre change : on repart de la première page, et la marque choisie reste si elle a de quoi répondre.
  const change = (part: Partial<AccessoryFilters>) => show(keptMaker(catalog, { ...filters, ...part }));

  const typeField = <FilterPicker label="Type" emptyText="Tous les types" options={typeOptions(catalog, filters)} value={filters.type} clearable onChange={(type) => change({ type })} />;

  return (
    // `accessories-light` : sur téléphone, moins d'effets à dessiner (19/12, coupures au défilement rapide), voir utilities.css.
    <div className="accessories-light relative">
      <div className="container-page space-y-5 py-4">
        <ResultsIntro kind={shelf.kind} />
        <ShopLayout title={<ResultsTitle current={category} categories={categories} />}>
          <FilterPanel
            applied={applied.map(({ label, without }) => ({ label, budget: "budget" in without, remove: () => change(without) }))}
            outside={typeField}
            action={`Voir ${count(found.length)}`}
            onClear={applied.length > 0 || filters.type ? () => show(NO_FILTER) : null}
          >
            {(inWindow) => (
              <>
                {inWindow ? null : typeField}
                {makers.length > 0 ? (
                  <FilterPicker label="Marque" emptyText="Toutes les marques" mobileEmptyText="Toutes les marques" options={makers} value={filters.maker} clearable onChange={(maker) => change({ maker })} />
                ) : null}
                <BudgetPicker presets={BUDGETS} value={filters.budget} count={(budget) => findAccessories(catalog, keptMaker(catalog, { ...filters, budget })).length} clearable onApply={(budget) => change({ budget })} />
                <OrderFilter order={filters.order} found={found.length} onChange={(order) => change({ order })} />
              </>
            )}
          </FilterPanel>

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
        </ShopLayout>
        <ChoiceHelp category={shelf} />
        <AccessoryDialog slug={open} onClose={() => setOpen(null)} />
      </div>
    </div>
  );
}
