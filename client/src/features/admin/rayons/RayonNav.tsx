"use client";

import BrandName from "@/components/ui/BrandName";
import { DEVICE_KINDS } from "@/config/catalog";
import { useCatalogBrandQuery, useCatalogCategoryQuery, useCatalogQuery, useMakersQuery } from "@/features/admin/api/catalogApi";
import { ALL, type Selection } from "./selection";

type Choice = { id: string | number; label: string; active: boolean; pick: Selection };

// Le choix du rayon, dans sa fenêtre : une ligne par niveau (catégorie, puis marque ou type, puis série ou marque
// d'accessoires). Une ligne n'apparaît qu'une fois le niveau au-dessus choisi.
export default function RayonNav({ selection, onSelect }: { selection: Selection; onSelect: (selection: Selection) => void }) {
  const { data: categories = [], error } = useCatalogQuery();
  const category = categories.find((item) => item.slug === selection.category);
  const device = category ? DEVICE_KINDS.includes(category.kind) : false;
  const { data: categoryPage } = useCatalogCategoryQuery(category?.id ?? 0, { skip: !category });
  const brands = category ? (categoryPage?.brands ?? []) : [];
  const brand = brands.find((item) => item.id === selection.brand);
  const { data: brandPage } = useCatalogBrandQuery(brand?.id ?? 0, { skip: !brand || !device });
  const { data: makers = [] } = useMakersQuery();

  const inCategory = { ...ALL, category: selection.category };
  const inBrand = { ...inCategory, brand: selection.brand };
  const leaves: Choice[] = !brand
    ? []
    : device
      ? (brandPage?.series ?? []).map((series) => ({ id: series.id, label: series.name, active: series.id === selection.series, pick: { ...inBrand, series: series.id } }))
      : makers.filter((maker) => maker.typeId === brand.id).map((maker) => ({ id: maker.id, label: maker.name, active: maker.id === selection.maker, pick: { ...inBrand, maker: maker.id } }));

  return (
    <nav aria-label="Rayons" className="space-y-2">
      <Row
        label="Catégorie"
        onSelect={onSelect}
        choices={[
          { id: "all", label: "Tous", active: !selection.category, pick: ALL },
          ...categories.map((item) => ({ id: item.id, label: item.name, active: item.slug === selection.category, pick: { ...ALL, category: item.slug } })),
        ]}
      />
      {brands.length > 0 ? (
        <Row
          label={device ? "Marque" : "Type"}
          onSelect={onSelect}
          choices={[
            { id: "all", label: device ? "Toutes les marques" : "Tous les types", active: !brand, pick: inCategory },
            ...brands.map((item) => ({ id: item.id, label: item.name, active: item.id === selection.brand, pick: { ...inCategory, brand: item.id } })),
          ]}
        />
      ) : null}
      {leaves.length > 0 ? (
        <Row
          label={device ? "Série" : "Marque"}
          onSelect={onSelect}
          choices={[{ id: "all", label: device ? "Toutes les séries" : "Toutes les marques", active: !selection.series && !selection.maker, pick: inBrand }, ...leaves]}
        />
      ) : null}
      {error ? <p className="field-error">Impossible de charger les rayons.</p> : null}
    </nav>
  );
}

// Un niveau : tous ses choix visibles d'un coup, sans défiler de côté.
function Row({ label, choices, onSelect }: { label: string; choices: Choice[]; onSelect: (selection: Selection) => void }) {
  return (
    <div role="group" aria-label={label} className="space-y-1.5">
      <p className="label">{label}</p>
      <div className="flex flex-wrap gap-1.5">
      {choices.map((choice) => (
        <button
          key={choice.id}
          type="button"
          aria-pressed={choice.active}
          onClick={() => onSelect(choice.pick)}
          className={`min-h-9 shrink-0 rounded-full border px-3.5 py-1.5 text-sm whitespace-nowrap transition-colors ${choice.active ? "border-blue bg-blue font-bold text-white" : "border-line bg-surface text-ink-muted hover:border-blue-ink hover:text-ink"}`}
        >
          <BrandName name={choice.label} />
        </button>
      ))}
      </div>
    </div>
  );
}
