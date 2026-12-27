"use client";

import type { ReactNode } from "react";
import { CONDITION_LABELS } from "@/config/catalog";
import AvailableToggle from "@/features/shop/AvailableToggle";
import BudgetPicker from "@/features/shop/BudgetPicker";
import { appliedFilters, countDevices, type FoundDevice, hasCondition, hasUsages, ordersOf, type Search, usageCounts, findDevices } from "@/features/shop/deviceSearch";
import FilterPanel from "@/features/shop/FilterPanel";
import FilterPicker from "@/features/shop/FilterPicker";
import type { PickerOption } from "@/features/shop/filterOptions";
import OrderFilter from "@/features/shop/OrderFilter";
import OrderPicker from "@/features/shop/OrderPicker";
import SegmentedFilter from "@/features/shop/SegmentedFilter";
import UsagePicker from "@/features/shop/UsagePicker";

// Aucun choix, dans un sélecteur dont chaque valeur a son bouton.
const ALL = "all";

// Les filtres d'une catégorie d'appareils : l'usage (PC), l'état, le budget, la marque, sa série et le tri.
export default function DeviceFilters({
  devices,
  search,
  found,
  brandField,
  series,
  onChange,
  onClear,
}: {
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
  const orders = ordersOf(devices, search.brand, search.usage);
  const usages = usageCounts(devices, search);
  const applied = appliedFilters(search, orders, usages);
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
    <UsagePicker value={usage} usages={usages} count={(wanted) => findDevices(devices, { ...search, brand: null, series: null, usage: wanted }).length} onPick={(next) => onChange({ usage: next })} />
  ) : null;
  const stateField = (
    <SegmentedFilter
      label="État"
      name="Neuf scellé ou occasion"
      value={condition ?? ALL}
      // Un état sans aucun résultat ne se choisit pas : il mènerait à une page vide.
      options={[{ value: ALL, label: "Tous les états" }, ...(["new", "refurbished"] as const).map((state) => ({ value: state, label: CONDITION_LABELS[state], disabled: state !== condition && !hasCondition(devices, search, state) }))]}
      onChange={(next) => onChange({ condition: next === ALL ? null : next })}
      onRemove={condition ? () => onChange({ condition: null }) : undefined}
    />
  );
  const budgetField = <BudgetPicker value={budget} count={(next) => countDevices(devices, { ...search, budget: next })} clearable onApply={(next) => onChange({ budget: next })} />;
  return (
    <FilterPanel
      applied={applied.map(({ label, without }) => ({ label, budget: "budget" in without, remove: () => onChange(without) }))}
      toggle={<AvailableToggle on={search.available ?? true} onChange={(available) => onChange({ available })} />}
      // Sur téléphone, une case par filtre (27/12, demande de Mehdi). Le tri y est une liste : ses quatre ou cinq noms ne tiennent pas
      // côte à côte sur un petit écran.
      fields={
        <>
          {stateField}
          <div className="filter-pair">
            <OrderPicker order={order} orders={orders} onChange={(next) => onChange({ order: next })} />
            {budgetField}
          </div>
          <div className="filter-pair">
            {brandField}
            {seriesField}
          </div>
        </>
      }
      always={usageField}
      onClear={applied.length > 0 ? onClear : null}
    >
      {stateField}
      {budgetField}
      {brandField}
      {seriesField}
      <OrderFilter order={order} found={found} orders={orders} onChange={(next) => onChange({ order: next })} />
    </FilterPanel>
  );
}
