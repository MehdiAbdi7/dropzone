"use client";

import Link from "next/link";
import { type RefObject, useEffect, useRef, useState } from "react";
import BrandName from "@/components/ui/BrandName";
import { CheckIcon } from "@/components/ui/icons";
import type { JourneyStep, JourneyStepKey } from "./journey";
import {
  type JourneyChoice,
  brandChoices,
  categoryChoices,
  modelChoices,
  seriesChoices,
} from "./journeyChoices";
import { useLazyJourneyBrandsQuery, useLazyJourneyCategoriesQuery, useLazyJourneyModelsQuery } from "./journeyApi";

// Ce que la liste d'une étape a besoin de savoir de la page : les slugs pour interroger l'API.
export type JourneyContext = {
  category: string;
  brand: string | null;
  series: string | null;
  product: string;
};

const ALL_LABELS: Partial<Record<JourneyStepKey, string>> = {
  category: "Voir toutes les catégories",
  brand: "Voir toutes les marques",
  series: "Voir toutes les séries",
  model: "Voir tous les modèles",
  condition: "Voir le neuf et l'occasion",
};

// Les choix d'une étape. L'état : déjà là, la page l'a lu sur le produit. Les autres se chargent à la première ouverture
// (cette liste n'est montée qu'à ce moment), et RTK Query garde la réponse pour les ouvertures
// suivantes. Les marques et les séries viennent du même appel.
// `shownBrand` : la marque dont on regarde les séries, celle de la fiche tant qu'on n'en a pas touché une autre.
function useStepChoices(step: JourneyStep, context: JourneyContext, conditions: JourneyChoice[], shownBrand: string | null) {
  const [loadCategories, categories] = useLazyJourneyCategoriesQuery();
  const [loadBrands, brands] = useLazyJourneyBrandsQuery();
  const [loadModels, models] = useLazyJourneyModelsQuery();
  const { category, brand, series } = context;

  useEffect(() => {
    if (step.key === "category") {
      loadCategories(undefined, true);
    } else if (step.key === "brand" || step.key === "series") {
      loadBrands(category, true);
    } else if (step.key === "model" && brand && series) {
      loadModels({ category, brand, series }, true);
    }
  }, [step.key, category, brand, series, loadCategories, loadBrands, loadModels]);

  switch (step.key) {
    case "condition":
      return { choices: conditions, status: "ready" as const };
    // La fiche elle-même : elle n'ouvre pas de liste.
    case "color":
      return { choices: [], status: "ready" as const };
    case "category":
      return {
        choices: categories.data ? categoryChoices(categories.data, category) : [],
        status: categories.isError ? ("error" as const) : categories.data ? ("ready" as const) : ("loading" as const),
      };
    case "brand":
      return {
        choices: brands.data ? brandChoices(brands.data, category, brand) : [],
        status: brands.isError ? ("error" as const) : brands.data ? ("ready" as const) : ("loading" as const),
      };
    case "series":
      return {
        // L'étape « Marque et série » change aussi de marque (26/12, « on n'arrive pas à choisir la marque »).
        brands: brands.data && brands.data.length > 1 ? brands.data.map((group) => group.brand) : [],
        choices: brands.data && shownBrand ? seriesChoices(brands.data, category, shownBrand, shownBrand === brand ? series : null) : [],
        status: brands.isError ? ("error" as const) : brands.data ? ("ready" as const) : ("loading" as const),
      };
    case "model":
      return {
        choices: models.data ? modelChoices(models.data, context.product) : [],
        status: models.isError ? ("error" as const) : models.data || !(brand && series) ? ("ready" as const) : ("loading" as const),
      };
  }
}

// Les lignes qui s'ouvrent sous une étape faite : les autres choix possibles, chacun un vrai lien
// (le Ctrl+clic marche), puis « Voir toutes … » vers la page de l'étape. Si la liste ne se charge
// pas, ce dernier lien reste utilisable.
export default function JourneyChoiceList({
  step,
  context,
  conditions,
  listRef,
  onNavigate,
}: {
  step: JourneyStep;
  context: JourneyContext;
  conditions: JourneyChoice[];
  listRef?: RefObject<HTMLDivElement | null>;
  onNavigate: () => void;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const shownBrand = picked ?? context.brand;
  const result = useStepChoices(step, context, conditions, shownBrand);
  const { choices, status } = result;
  const brandTabs = "brands" in result ? (result.brands ?? []) : [];
  const ownRef = useRef<HTMLDivElement>(null);
  const ref = listRef ?? ownRef;

  // Les lignes d'une liste chargée par l'API n'existent qu'à l'arrivée de la réponse, après
  // l'ouverture : useListDismiss cherche alors le choix actuel trop tôt. Quand la liste est prête,
  // le focus va sur le choix actuel pour que le clavier (↑ ↓, Échap, Tab) parte de là.
  useEffect(() => {
    if (status === "ready") {
      ref.current?.querySelector<HTMLElement>("[data-current]")?.focus();
    }
  }, [status, ref]);

  return (
    <div ref={ref} role="list" aria-label={`Changer de ${step.label.toLowerCase()}`} className="filter-list">
      {status === "loading" ? <p className="journey-note">Chargement…</p> : null}
      {status === "error" ? <p className="journey-note">Impossible de charger la liste.</p> : null}
      {brandTabs.length > 0 ? (
        <div role="group" aria-label="Marque" className="journey-brands">
          {brandTabs.map((one) => (
            <button key={one.slug} type="button" aria-pressed={one.slug === shownBrand} onClick={() => setPicked(one.slug)}>
              <BrandName name={one.name} />
            </button>
          ))}
        </div>
      ) : null}
      {choices.map((choice) => (
        <Link
          key={choice.href}
          href={choice.href}
          role="listitem"
          aria-current={choice.selected ? "true" : undefined}
          data-current={choice.selected ? "" : undefined}
          onClick={onNavigate}
          className="filter-option"
        >
          <span className="filter-check">{choice.selected ? <CheckIcon size={16} /> : null}</span>
          <span className="min-w-0 flex-1 break-words">{step.key === "brand" ? <BrandName name={choice.label} /> : choice.label}</span>
          <span className="filter-detail">{choice.detail}</span>
        </Link>
      ))}
      {step.href ? (
        <Link href={step.href} role="listitem" onClick={onNavigate} className="journey-all">
          ← {ALL_LABELS[step.key]}
        </Link>
      ) : null}
    </div>
  );
}
