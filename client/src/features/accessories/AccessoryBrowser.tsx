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
import OrderPicker from "@/features/shop/OrderPicker";
import { typeIcon } from "./typeIcon";
import ResultList, { backToResults } from "@/features/shop/ResultList";
import { countLabel, pageFrom } from "@/features/shop/results";
import SegmentedFilter from "@/features/shop/SegmentedFilter";
import ShopLayout from "@/features/shop/ShopLayout";
import { formatPrice } from "@/lib/format";
import type { AccessoryCatalog } from "@/types/api";
import AccessoryCard from "./AccessoryCard";
import AccessoryDialog from "./AccessoryDialog";
import { type AccessoryFilters, appliedFilters, filtersHref, findAccessories, keptMaker, makerOptions, nearestPrice, NO_FILTER, readFilters, typeChips } from "./filters";

const count = (many: number) => countLabel("accessory", many);

// Les fourchettes toutes prêtes, à l'échelle d'un accessoire.
const BUDGETS: Budget[] = [
  { min: null, max: 2_000 },
  { min: 2_000, max: 5_000 },
  { min: 5_000, max: 10_000 },
  { min: 10_000, max: null },
];

// Jusqu'ici, les marques se voient toutes dans le bloc de gauche (« Toutes » comprise) ; au-delà, elles reprennent leur liste.
const MAKERS_SHOWN = 6;

// La page d'une catégorie d'accessoires, le même bloc que les appareils (24/12, demande de Mehdi) : ses types en puces au-dessus, les
// filtres (marque, budget, tri) et les accessoires qui répondent, chacun avec sa fenêtre d'achat.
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
  const types = typeChips(catalog, filters);

  function show(next: AccessoryFilters) {
    window.history.pushState(null, "", filtersHref(category.slug, next));
    backToResults();
  }
  // Un filtre change : on repart de la première page, et la marque choisie reste si elle a de quoi répondre.
  const change = (part: Partial<AccessoryFilters>) => show(keptMaker(catalog, { ...filters, ...part }));

  // Un seul type : rien à choisir.
  const typeField = filters.type && types.length > 1 ? <SegmentedFilter label="Type" name="Type d'accessoire" roomy value={filters.type} options={types.map((type) => {
    const Icon = typeIcon(type.label);
    return { ...type, icon: <Icon size={16} className="shrink-0" /> };
  })} onChange={(type) => change({ type })} /> : null;

  const makerField = makers.length > 0 ? <FilterPicker label="Marque" emptyText="Toutes les marques" mobileEmptyText="Toutes les marques" options={makers} value={filters.maker} clearable unit="article" onChange={(maker) => change({ maker })} /> : null;
  const budgetField = (quick: boolean) => (
    <BudgetPicker presets={BUDGETS} value={filters.budget} count={(budget) => findAccessories(catalog, keptMaker(catalog, { ...filters, budget })).length} clearable quick={quick} onApply={(budget) => change({ budget })} />
  );
  const orderField = <OrderFilter order={filters.order} found={found.length} onChange={(order) => change({ order })} />;

  return (
    // `accessories-light` : sur téléphone, moins d'effets à dessiner (19/12, coupures au défilement rapide), voir utilities.css.
    <div className="accessories-light relative">
      <div className="container-page space-y-5 py-4">
        <div className="first-screen space-y-5">
          <ResultsIntro kind={shelf.kind} />
          <ShopLayout title={<ResultsTitle current={category} categories={categories} />}>
            <FilterPanel
              applied={applied.map(({ label, without }) => ({ label, budget: "budget" in without, remove: () => change(without) }))}
              always={typeField}
              // Deux champs et le tri laissaient ce bloc à moitié vide (25/12, remarque de Mehdi) : leurs choix s'y voient directement.
              block={
                <>
                  {makers.length > MAKERS_SHOWN ? (
                    makerField
                  ) : makers.length > 0 ? (
                    <SegmentedFilter
                      label="Marque"
                      name="Marque de l'accessoire"
                      value={filters.maker ?? ""}
                      options={makers.map(({ value, label, detail }) => ({ value: value ?? "", label: value ? label : "Toutes", count: Number(detail) }))}
                      onChange={(maker) => change({ maker: maker || null })}
                      onRemove={filters.maker ? () => change({ maker: null }) : undefined}
                    />
                  ) : null}
                  {budgetField(true)}
                  {orderField}
                </>
              }
              // Sur téléphone et tablette debout, une case par filtre, comme les appareils (27/12, demande de Mehdi).
              fields={
                <>
                  <div className="filter-pair">
                    <OrderPicker order={filters.order} onChange={(order) => change({ order })} />
                    {budgetField(false)}
                  </div>
                  {makerField}
                </>
              }
              onClear={applied.length > 0 ? () => show({ ...NO_FILTER, type: filters.type }) : null}
            >
              {makerField}
              {budgetField(false)}
              {orderField}
            </FilterPanel>

            <ResultList
              title={found.length === 0 ? `Rien ${filters.budget ? "entre ces prix" : "de disponible"} pour le moment` : count(found.length)}
              note={nearest === null ? null : `Le prix le plus proche est à ${formatPrice(nearest)}.`}
              items={found}
              page={pageFrom(address.get("page"))}
              arrows
              // Une page tournée remplace l'adresse : « précédent » défait le dernier filtre, pas chaque page.
              onPage={(page) => window.history.replaceState(null, "", filtersHref(category.slug, filters, page))}
            >
              {(item) => <AccessoryCard item={item} category={category} onOpen={() => setOpen(item.slug)} />}
            </ResultList>
          </ShopLayout>
        </div>
        <ChoiceHelp category={shelf} />
        <AccessoryDialog slug={open} onClose={() => setOpen(null)} />
      </div>
    </div>
  );
}
