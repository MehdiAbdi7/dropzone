"use client";

import type { ReactNode } from "react";
import { CONDITION_LABELS } from "@/config/catalog";
import AvailableToggle from "@/features/shop/AvailableToggle";
import BudgetPicker from "@/features/shop/BudgetPicker";
import { appliedFilters, countDevices, type FoundDevice, hasCondition, hasUsages, ordersOf, type Search, usageCounts } from "@/features/shop/deviceSearch";
import FilterPanel from "@/features/shop/FilterPanel";
import FilterPicker from "@/features/shop/FilterPicker";
import type { PickerOption } from "@/features/shop/filterOptions";
import OrderFilter from "@/features/shop/OrderFilter";
import { countLabel } from "@/features/shop/results";
import SegmentedFilter from "@/features/shop/SegmentedFilter";
import type { Category } from "@/types/api";

// Aucun choix, dans un sélecteur dont chaque valeur a son bouton.
const ALL = "all";

// Les filtres d'une catégorie d'appareils : l'usage (PC), l'état, le budget, la marque, sa série et le tri.
export default function DeviceFilters({
  category,
  devices,
  search,
  found,
  brandField,
  series,
  onChange,
  onClear,
}: {
  category: Category;
  devices: FoundDevice[];
  search: Search;
  // Combien d'appareils répondent.
  found: number;
  brandField: ReactNode;
  // Les séries de la marque choisie ; vide sans marque.
  series: PickerOption[];
  onChange: (part: Partial<Search>) => void;
  onClear: () => void;
}) {
  const { condition, usage, budget, order } = search;
  // La série a son champ, toujours visible à côté de la marque (24/12, demande de Mehdi) : elle ne compte pas dans le bouton.
  const orders = ordersOf(devices);
  const applied = appliedFilters(search, orders);
  const seriesField = (
    <FilterPicker
      label="Série"
      emptyText="Toutes les séries"
      options={series}
      value={search.series}
      clearable
      lockedText={search.brand === null ? "Choisissez une marque" : series.length === 0 ? "Pas de série" : undefined}
      onChange={(next) => onChange({ series: next })}
    />
  );
  // Le premier choix d'un PC (24/12, question de Mehdi) : il en écarte plus de la moitié d'un geste. Toujours visible, même sur téléphone.
  const usageField = hasUsages(devices) ? (
    <SegmentedFilter
      label="Usage"
      name="Usage du PC"
      value={usage ?? ALL}
      options={[{ value: ALL, label: "Tous les usages", short: "Tous" }, ...usageCounts(devices, search).map(({ slug, label, short, count }) => ({ value: slug, label, short, count, disabled: count === 0 && slug !== usage }))]}
      onChange={(next) => onChange({ usage: next === ALL ? null : next })}
    />
  ) : null;
  return (
    <FilterPanel
      applied={applied.map(({ label, without }) => ({ label, budget: "budget" in without, remove: () => onChange(without) }))}
      title="État, tri et budget"
      toggle={<AvailableToggle on={search.available ?? true} onChange={(available) => onChange({ available })} />}
      outside={
        <>
          {brandField}
          {seriesField}
        </>
      }
      always={usageField}
      action={`Voir ${countLabel(category.kind, found)}`}
      onClear={applied.length > 0 ? onClear : null}
    >
      {(inWindow) => (
        <>
          <SegmentedFilter
            label="État"
            name="Neuf scellé ou occasion"
            value={condition ?? ALL}
            // Un état sans aucun résultat ne se choisit pas : il mènerait à une page vide.
            options={[{ value: ALL, label: "Les deux" }, ...(["new", "refurbished"] as const).map((state) => ({ value: state, label: CONDITION_LABELS[state], disabled: state !== condition && !hasCondition(devices, search, state) }))]}
            onChange={(next) => onChange({ condition: next === ALL ? null : next })}
            onRemove={condition ? () => onChange({ condition: null }) : undefined}
          />
          <BudgetPicker value={budget} count={(next) => countDevices(devices, { ...search, budget: next })} clearable onApply={(next) => onChange({ budget: next })} />
          {/* Sur téléphone, la marque et la série restent dehors, à côté du bouton. */}
          {inWindow ? null : (
            <>
              {brandField}
              {seriesField}
            </>
          )}
          <OrderFilter order={order} found={found} orders={orders} onChange={(next) => onChange({ order: next })} />
        </>
      )}
    </FilterPanel>
  );
}
