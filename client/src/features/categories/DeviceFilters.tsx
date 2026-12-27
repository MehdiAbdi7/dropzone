"use client";

import type { ReactNode } from "react";
import { LayersIcon } from "@/components/ui/icons";
import { CONDITION_LABELS } from "@/config/catalog";
import AvailableToggle from "@/features/shop/AvailableToggle";
import { sliderBounds } from "@/features/shop/budget";
import BudgetPicker from "@/features/shop/BudgetPicker";
import BudgetSliders from "@/features/shop/BudgetSliders";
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
      icon={<LayersIcon size={18} className="shrink-0" />}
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
  const bounds = sliderBounds(devices.flatMap((device) => device.offers.map((offer) => offer.price)));
  const budgetField = <BudgetPicker bounds={bounds} value={budget} count={(next) => countDevices(devices, { ...search, budget: next })} clearable onApply={(next) => onChange({ budget: next })} />;
  // Les cases du téléphone (27/12, demandes de Mehdi) : l'état, le tri à côté du budget, la marque à côté de la série.
  const fields = (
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
  );
  // Le bloc de gauche (27/12, idée de Mehdi) : le budget y est ouvert, et le tri finit en bas.
  const block = (
    <>
      {stateField}
      <div className="filter-pair">
        {brandField}
        {seriesField}
      </div>
      <BudgetSliders value={budget} bounds={bounds} count={(next) => countDevices(devices, { ...search, budget: next })} onApply={(next) => onChange({ budget: next })} />
      {/* Les choix du tri à vue (27/12, demande de Mehdi). */}
      <OrderFilter order={order} found={found} orders={orders} onChange={(next) => onChange({ order: next })} />
    </>
  );
  return (
    <FilterPanel
      applied={applied.map(({ label, without }) => ({ label, budget: "budget" in without, remove: () => onChange(without) }))}
      toggle={<AvailableToggle on={search.available ?? true} onChange={(available) => onChange({ available })} />}
      fields={fields}
      block={block}
      always={usageField}
      onClear={applied.length > 0 ? onClear : null}
    />
  );
}
