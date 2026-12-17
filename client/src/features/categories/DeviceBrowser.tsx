"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import type { Palette } from "@/config/colors";
import { type Budget, budgetLabel, budgetSearch, filterByBudget, inBudget, nearestOutside, seriesPrices } from "@/features/shop/budget";
import BudgetPicker from "@/features/shop/BudgetPicker";
import { CAPSULE_WRAP } from "@/features/shop/capsule";
import { deviceBrandOptions, OTHERS } from "@/features/shop/filterOptions";
import FilterPicker from "@/features/shop/FilterPicker";
import ModelCard from "@/features/shop/ModelCard";
import { CategoryJourney } from "@/features/shop/ProductJourney";
import SeriesCard from "@/features/shop/SeriesCard";
import { setBudget, useBudget } from "@/features/shop/useBudget";
import { formatPrice } from "@/lib/format";
import type { BrandSeries, Category, ProductCard } from "@/types/api";
import { filterByUsage, hasUsages, usageLabel, usageOptions } from "@/features/shop/usage";
import ShopSearch from "./ShopSearch";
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
export default function DeviceBrowser({
  category,
  groups,
  others,
  palette,
  usage,
}: {
  category: Category;
  groups: BrandSeries[];
  others: ProductCard[];
  palette: Palette;
  // Le tri par usage (PC portables, 14/12), lu dans l'adresse ; `null` : tous.
  usage: string | null;
}) {
  const pathname = usePathname();
  const wanted = brandSlugFromPath(pathname, category.slug);
  const budget = useBudget();
  const affordable = (list: ProductCard[], wantedBudget: Budget | null) => (wantedBudget ? list.filter((product) => inBudget(product.minPrice, wantedBudget)) : list);
  const extras = affordable(others, budget);
  // Les produits sans marque n'ont pas d'usage : ils sortent du tri.
  const showOthers = !usage && wanted === OTHERS && others.length > 0;
  const byUse = filterByUsage(groups, usage);
  const shown = filterByBudget(byUse, budget);
  // La marque de l'adresse reste affichée même sans série de ce tri ; sinon la première qui en a.
  const group = showOthers ? undefined : pickBrand(wanted && wanted !== OTHERS ? groups : shown.length > 0 ? shown : groups, wanted);
  const series = shown.find((one) => one.brand.slug === group?.brand.slug)?.series ?? [];
  const byUsage = category.kind === "laptop" && hasUsages(groups);
  const search = budgetSearch(usage ? `usage=${usage}` : "", budget);
  const query = search ? `?${search}` : "";
  const current = showOthers ? OTHERS : group?.brand.slug;
  const currentName = showOthers ? "Autres" : group?.brand.name;

  const brandOptions = deviceBrandOptions(shown, usage ? 0 : extras.length);
  // Le parcours : une marque n'est « choisie » que si l'adresse la nomme.
  const chosenBrand = showOthers ? { name: "Autres", slug: OTHERS } : wanted && group ? group.brand : null;

  // Choisir une marque dans la liste : l'adresse change sans recharger (la marque affichée se relit
  // dans l'adresse). La liste n'a pas de ligne « aucune marque » : `null` n'arrive jamais ici.
  function select(slug: string | null) {
    if (slug) {
      window.history.pushState(null, "", `/boutique/${category.slug}/${slug}${query}`);
    }
  }

  function selectUsage(next: string | null) {
    const address = budgetSearch(next ? `usage=${next}` : "", budget);
    window.history.pushState(null, "", address ? `${pathname}?${address}` : pathname);
  }

  // Ce que la fenêtre « Budget » annonce avant de confirmer : les séries de la marque affichée.
  function countFor(next: Budget | null) {
    if (showOthers) return affordable(others, next).length;
    return filterByBudget(byUse, next).find((one) => one.brand.slug === group?.brand.slug)?.series.length ?? 0;
  }

  function applyBudget(next: Budget | null) {
    setBudget(next);
    const address = budgetSearch(window.location.search.slice(1), next);
    window.history.replaceState(null, "", address ? `${pathname}?${address}` : pathname);
  }

  // Le prix le plus proche de la fourchette dans ce qui est affiché, pour le message « rien trouvé ».
  const closest = budget
    ? nearestOutside(showOthers ? others.map((product) => product.minPrice) : (byUse.find((one) => one.brand.slug === group?.brand.slug)?.series ?? []).flatMap(seriesPrices), budget)
    : null;

  // Le titre de l'onglet suit la marque : la page ne se recharge pas, Next ne le recalcule pas.
  useEffect(() => {
    setTabTitle(currentName ? [currentName, category.name] : [category.name]);
  }, [currentName, category.name]);

  return (
    <div className="container-page space-y-5 py-4">
      <CategoryJourney category={category} brand={chosenBrand} />
      <header className="space-y-1">
        <h1 className="text-3xl">{category.name}</h1>
        <p className="text-ink-muted">{chosenBrand ? "Choisissez votre série" : "Choisissez la marque puis la série"}, de la plus récente à la plus ancienne.</p>
      </header>

      {/* La capsule (25/11, demande de Mehdi) : la recherche et la liste des marques, collées sous
          l'en-tête au défilement. Même capsule que la page Accessoires. Remplace les puces de
          marques, qui disparaissaient sous l'en-tête et qu'on ne devinait pas à faire défiler. */}
      <div className={CAPSULE_WRAP}>
        <div className="filter-capsule">
          <ShopSearch category={category.slug} className="min-w-0 flex-1 max-sm:basis-full" />
          {/* Pas de bouton pour une catégorie sans aucune marque : il ouvrirait une liste vide. */}
          {brandOptions.length > 0 ? (
            <FilterPicker label="Marque" emptyText="Marque" options={brandOptions} value={current ?? null} onChange={select} />
          ) : null}
          <BudgetPicker value={budget} count={countFor} onApply={applyBudget} ownRow={byUsage} />
          {byUsage ? (
            <FilterPicker label="Usage" emptyText="Tous" mobileEmptyText="Tout usage" options={usageOptions(group?.series ?? [])} value={usage} onChange={selectUsage} />
          ) : null}
        </div>
      </div>

      {/* Dit aux lecteurs d'écran que la liste a changé : l'adresse et les séries changent, sans rechargement. */}
      <p role="status" className="sr-only">
        {showOthers ? `Autres : ${extras.length} modèles` : group ? `${group.brand.name} : ${series.length} séries` : ""}
      </p>

      {showOthers && extras.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {extras.map((product) => (
            <li key={product.id} className="flex">
              <ModelCard product={product} sizes="(min-width: 1024px) 280px, (min-width: 768px) 33vw, 50vw" />
            </li>
          ))}
        </ul>
      ) : group && series.length > 0 ? (
        // Deux affiches par ligne sur téléphone, trois sur grand écran.
        <ul className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
          {series.map((one, index) => (
            <li key={one.slug}>
              <SeriesCard
                series={one}
                href={`/boutique/${category.slug}/${group.brand.slug}/${one.slug}${query}`}
                palette={palette}
                priority={index === 0}
              />
            </li>
          ))}
        </ul>
      ) : (
        <div className="card space-y-3 p-6">
          <p>
            {budget
              ? `Rien entre ces prix chez ${currentName ?? "cette marque"} pour le moment.${closest === null ? "" : ` Le plus proche est à ${formatPrice(closest)}.`}`
              : usage && group
                ? `Aucun PC « ${usageLabel(usage)} » chez ${group.brand.name} pour le moment.`
                : "Aucun appareil de cette catégorie pour le moment."}
          </p>
          {budget ? (
            <button type="button" className="btn btn-secondary" onClick={() => applyBudget(null)}>
              Retirer le budget ({budgetLabel(budget)})
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}
