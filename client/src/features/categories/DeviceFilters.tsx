"use client";

import type { ReactNode } from "react";
import { CONDITION_LABELS } from "@/config/catalog";
import BudgetPicker from "@/features/shop/BudgetPicker";
import { appliedFilters, countDevices, type FoundDevice, hasCondition, hasUsages, type Search, usageOptions } from "@/features/shop/deviceSearch";
import FilterPanel from "@/features/shop/FilterPanel";
import FilterPicker from "@/features/shop/FilterPicker";
import type { PickerOption } from "@/features/shop/filterOptions";
import OrderFilter from "@/features/shop/OrderFilter";
import { countLabel } from "@/features/shop/results";
import SegmentedFilter from "@/features/shop/SegmentedFilter";
import type { Category } from "@/types/api";

// Les filtres d'une catégorie d'appareils : l'état, l'usage (PC), le budget, la marque, sa série et le tri. La série n'est là qu'en
// résultats : la vitrine EST le choix de la série.
export default function DeviceFilters({
  category,
  devices,
  search,
  searching,
  showcase,
  found,
  brandField,
  series,
  onChange,
  onClear,
}: {
  category: Category;
  // Vide (rien en stock, ou une API pas encore à jour) : seule la marque se choisit.
  devices: FoundDevice[];
  search: Search;
  searching: boolean;
  // La catégorie a une vitrine d'affiches : « Tout effacer » y ramène. Sinon il n'est là que s'il y a quelque chose à effacer.
  showcase: boolean;
  // Combien d'appareils répondent.
  found: number;
  brandField: ReactNode;
  // Les séries de la marque choisie ; vide sans marque.
  series: PickerOption[];
  onChange: (part: Partial<Search>) => void;
  onClear: () => void;
}) {
  const { condition, usage, budget, order } = search;
  // En résultats, un état pas encore choisi montre ce qu'on voit : les deux.
  const shownState = condition ?? (searching ? "both" : null);
  const chosenSeries = series.find(({ value }) => value !== null && value === search.series);
  const applied = [...(chosenSeries ? [{ label: chosenSeries.label, without: { series: null } }] : []), ...appliedFilters(search)];
  return (
    <FilterPanel
      searching={searching}
      applied={applied.map(({ label, without }) => ({ label, remove: () => onChange(without) }))}
      outside={brandField}
      action={searching ? `Voir ${countLabel(category.kind, found)}` : "Voir les séries"}
      onClear={searching && (showcase || applied.length > 0) ? onClear : null}
    >
      {devices.length === 0
        ? null
        : (inWindow) => (
            <>
              <SegmentedFilter
                label="État"
                name="Neuf scellé ou occasion"
                value={shownState}
                // Un état sans aucun résultat ne se choisit pas : il mènerait à une page vide.
                options={(["both", "new", "refurbished"] as const).map((state) => ({ value: state, label: state === "both" ? "Les deux" : CONDITION_LABELS[state], disabled: state !== shownState && !hasCondition(devices, search, state) }))}
                onChange={(next) => onChange({ condition: next })}
                onRemove={condition && condition !== "both" ? () => onChange({ condition: null }) : undefined}
              />
              {category.kind === "laptop" && hasUsages(devices) ? (
                <FilterPicker label="Usage" emptyText="Tous les usages" mobileEmptyText="Tous les usages" options={usageOptions(devices, search)} value={usage} clearable onChange={(next) => onChange({ usage: next })} />
              ) : null}
              <BudgetPicker value={budget} count={(next) => countDevices(devices, { ...search, budget: next })} clearable onApply={(next) => onChange({ budget: next })} />
              {/* Dans la fenêtre du téléphone aussi, en résultats : c'est elle qui ouvre la série. */}
              {inWindow && !searching ? null : brandField}
              {searching ? (
                <FilterPicker
                  label="Série"
                  emptyText="Toutes les séries"
                  options={series}
                  value={search.series}
                  clearable
                  lockedText={search.brand === null ? "Choisissez une marque" : series.length === 0 ? "Pas de série" : undefined}
                  onChange={(next) => onChange({ series: next })}
                />
              ) : null}
              <OrderFilter order={order} searching={searching} found={found} inWindow={inWindow} onChange={(next) => onChange({ order: next })} />
            </>
          )}
    </FilterPanel>
  );
}
