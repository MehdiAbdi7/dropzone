"use client";

import PageTitle from "@/components/ui/PageTitle";
import RisingSubtitle from "@/features/home/RisingSubtitle";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { Palette } from "@/config/colors";
import { type Budget, budgetLabel, budgetSearch, filterByBudget, inBudget, nearestOutside, seriesPrices } from "@/features/shop/budget";
import BudgetPicker from "@/features/shop/BudgetPicker";
import { OTHERS } from "@/features/shop/filterOptions";
import FilterPicker from "@/features/shop/FilterPicker";
import ModelCard from "@/features/shop/ModelCard";
import { CategoryJourney } from "@/features/shop/ProductJourney";
import ChoiceHelp from "@/features/shop/ChoiceHelp";
import SeriesCover from "@/features/shop/SeriesCover";
import SeriesStage from "@/features/shop/SeriesStage";
import { setBudget, useBudget } from "@/features/shop/useBudget";
import { formatPrice } from "@/lib/format";
import type { BrandSeries, Category, ProductCard } from "@/types/api";
import { brandAfter, brandChoices, usageChoices } from "@/features/shop/shopFilters";
import { filterByUsage, hasUsages, usageLabel } from "@/features/shop/usage";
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
  const seriesHref = (slug: string) => `/boutique/${category.slug}/${group?.brand.slug}/${slug}${query}`;
  const current = showOthers ? OTHERS : group?.brand.slug;
  const currentName = showOthers ? "Autres" : group?.brand.name;

  const brandOptions = brandChoices(groups, usage, budget, usage ? 0 : extras.length);
  // Le parcours : une marque n'est « choisie » que si l'adresse la nomme.
  const chosenBrand = showOthers ? { name: "Autres", slug: OTHERS } : wanted && group ? group.brand : null;

  // Ce que la page dit quand elle a changé de marque toute seule ; affiché tant qu'on regarde cette marque-là.
  const [notice, setNotice] = useState<{ text: string; to: string; from: { slug: string; name: string } } | null>(null);
  const nameOf = (slug: string) => groups.find((one) => one.brand.slug === slug)?.brand.name ?? "Autres";

  // L'adresse d'une marque avec ses filtres. `null` : la page de la catégorie, sans marque nommée.
  function address(brand: string | null, nextUsage: string | null, nextBudget: Budget | null) {
    const filters = budgetSearch(nextUsage ? `usage=${nextUsage}` : "", nextBudget);
    const path = `/boutique/${category.slug}${brand ? `/${brand}` : ""}`;
    return filters ? `${path}?${filters}` : path;
  }

  // Changer l'usage ou le budget : la marque affichée reste si elle a de quoi, sinon une autre prend sa place.
  function follow(nextUsage: string | null, nextBudget: Budget | null, why: (name: string) => string, replace: boolean) {
    const now = group?.brand.slug ?? null;
    const target = brandAfter(groups, nextUsage, nextBudget, now);
    const moved = target !== null && target !== now;
    const url = address(moved ? target : wanted, nextUsage, nextBudget);
    if (replace) window.history.replaceState(null, "", url);
    else window.history.pushState(null, "", url);
    setNotice(moved && now ? { text: `${why(nameOf(now))} : voici ${nameOf(target)}.`, to: target, from: { slug: now, name: nameOf(now) } } : null);
  }

  // Choisir une marque dans la liste : l'adresse change sans recharger (la marque affichée se relit dans l'adresse). Une
  // marque qui n'a rien de l'usage choisi le retire. La liste n'a pas de ligne « aucune marque » : `null` n'arrive jamais ici.
  function select(slug: string | null) {
    if (!slug) return;
    const keeps = !usage || filterByUsage(groups, usage).some((one) => one.brand.slug === slug);
    window.history.pushState(null, "", address(slug, keeps ? usage : null, budget));
    setNotice(null);
  }

  function selectUsage(next: string | null) {
    follow(next, budget, (name) => `Pas de ${name} « ${usageLabel(next)} »`, false);
  }

  // Ce que la fenêtre « Budget » annonce avant de confirmer : les séries de toutes les marques (la page en changera si besoin).
  function countFor(next: Budget | null) {
    if (showOthers) return affordable(others, next).length;
    return filterByBudget(byUse, next).reduce((total, one) => total + one.series.length, 0);
  }

  function applyBudget(next: Budget | null) {
    setBudget(next);
    if (showOthers) {
      window.history.replaceState(null, "", address(wanted, usage, next));
      return;
    }
    follow(usage, next, (name) => `Rien dans ce budget chez ${name}`, true);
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
    <div className="container-page py-4 lg:flex lg:flex-1 lg:flex-col">
      {/* Le premier écran : sur téléphone, il descend jusqu'à la barre du bas (series-stage.css) ; l'aide vient après. */}
      <div className="series-view shrink-0 space-y-5">
      <CategoryJourney category={category} brand={chosenBrand} />
      <header className="series-head space-y-1 text-center">
        <PageTitle title={category.name} />
        <RisingSubtitle className="text-ink-muted" text={`${chosenBrand ? "Choisissez votre série" : "Choisissez la marque puis la série"}.`} />
      </header>

      {/* La capsule (25/11, demande de Mehdi) : la marque, le budget et l'usage. Elle défile avec la page (23/12) :
          seule la barre du parcours reste collée sous l'en-tête, les deux au même endroit se chevauchaient. Pas de
          recherche ici (23/12) : toutes les séries sont à l'écran, et la loupe du menu cherche un modèle précis. */}
      <div className="relative z-10">
        <div className="filter-capsule sm:mx-auto sm:w-fit">
          {/* Pas de bouton pour une catégorie sans aucune marque : il ouvrirait une liste vide. */}
          {brandOptions.length > 0 ? (
            <FilterPicker label="Marque" emptyText="Marque" options={brandOptions} value={current ?? null} onChange={select} />
          ) : null}
          <BudgetPicker value={budget} count={countFor} onApply={applyBudget} ownRow={byUsage} />
          {byUsage ? (
            <FilterPicker label="Usage" emptyText="Tous" mobileEmptyText="Tout usage" options={usageChoices(groups, group?.brand.slug, usage, budget)} value={usage} onChange={selectUsage} />
          ) : null}
        </div>
      </div>

      {notice && notice.to === current ? (
        <p role="status" className="card flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
          <span className="font-semibold">{notice.text}</span>
          <button type="button" className="chip" onClick={() => select(notice.from.slug)}>
            Revenir à {notice.from.name}
          </button>
        </p>
      ) : null}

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
        <SeriesStage
          key={group.brand.slug}
          label="Séries"
          series={series.map((one) => ({
            ...one,
            count: `${one.models.length} modèle${one.models.length > 1 ? "s" : ""}`,
            chips: one.models,
            cover: (sizes, priority) => <SeriesCover series={one} palette={palette} sizes={sizes} priority={priority} />,
            hasCover: Boolean(one.coverUrl),
          }))}
          hrefOf={seriesHref}
        />
      ) : (
        <div className="card space-y-3 p-6">
          <p>
            {budget
              ? `Rien entre ces prix chez ${currentName ?? "cette marque"} pour le moment.${closest === null ? "" : ` Le plus proche est à ${formatPrice(closest)}.`}`
              : usage && group
                ? `Aucun PC « ${usageLabel(usage)} » chez ${group.brand.name} pour le moment.`
                : "Aucun appareil de cette catégorie pour le moment."}
          </p>
          {usage ? (
            <button type="button" className="btn btn-secondary mr-2" onClick={() => selectUsage(null)}>
              Voir tous les usages
            </button>
          ) : null}
          {budget ? (
            <button type="button" className="btn btn-secondary" onClick={() => applyBudget(null)}>
              Retirer le budget ({budgetLabel(budget)})
            </button>
          ) : null}
        </div>
      )}
      </div>
      <ChoiceHelp category={category} />
    </div>
  );
}
