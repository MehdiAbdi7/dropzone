"use client";

import { useState, type ReactNode } from "react";
import { usePartCategoriesQuery, usePartDevicesQuery, usePartsQuery, type PartRow } from "@/features/admin/api/partsApi";
import { activeCategoryId, partsOfModel, partState, visibleParts, categoriesOf, deviceOfModel, namedByDevice } from "./partsView";

// Choisir une pièce du stock : les catégories en pastilles, une recherche dans la catégorie choisie, puis la liste avec
// le stock. Partagé par les réparations et les reprises : chaque écran dit seulement ce qu'il écrit sous le nom
// (`details`) et quel bouton il met au bout de la ligne (`action`).
export default function PartPicker({
  modelId,
  allCategories = false,
  details,
  action,
  footer,
}: {
  // L'appareil de la reprise : on montre d'abord les seules pièces qui vont dessus.
  modelId?: number;
  // Une pastille « Toutes » en tête, ouverte à l'arrivée. Sans elle, la première catégorie est ouverte.
  allCategories?: boolean;
  details: (part: PartRow) => ReactNode;
  action: (part: PartRow) => ReactNode;
  // Sous la liste, avec la catégorie ouverte (créer au démontage une pièce qui n'y est pas).
  footer?: (categoryId: number) => ReactNode;
}) {
  const { data: parts } = usePartsQuery("");
  const { data: everyCategory } = usePartCategoriesQuery();
  const { data: brands } = usePartDevicesQuery();
  // Sur un appareil connu, seules les catégories de son type (16/12) ; sinon toutes, celles des PC marquées « (PC) ».
  const device = deviceOfModel(brands ?? [], modelId);
  const categories = everyCategory ? (device ? categoriesOf(everyCategory, device) : namedByDevice(everyCategory)) : undefined;
  const [wanted, setWanted] = useState<number | null>(null);
  const [text, setText] = useState("");
  // `null` : pas encore choisi, on suit les pièces (celles de l'appareil s'il y en a, sinon toutes).
  const [onlyDevice, setOnlyDevice] = useState<boolean | null>(null);

  const forDevice = modelId === undefined ? [] : partsOfModel(parts ?? [], modelId);
  const restricted = modelId !== undefined && (onlyDevice ?? forDevice.length > 0);
  const active = allCategories && wanted === null ? null : activeCategoryId(categories ?? [], wanted);
  const searching = text.trim() !== "";
  // Tant qu'aucune pastille n'a été touchée, la recherche cherche partout ; ensuite, dans la catégorie choisie.
  const open = searching && wanted === null ? null : active;
  const known = new Set((categories ?? []).map((category) => category.id));
  const shown = visibleParts(restricted ? forDevice : (parts ?? []).filter((part) => known.has(part.categoryId)), open, text);
  const categoryName = (id: number) => categories?.find((category) => category.id === id)?.name;
  const chips = [...(allCategories ? [{ id: null, name: "Toutes" }] : []), ...(categories ?? [])];

  return (
    <div className="space-y-3">
      {modelId !== undefined ? (
        <div role="group" aria-label="Quelles pièces montrer ?" className="segmented">
          <button type="button" aria-pressed={restricted} onClick={() => setOnlyDevice(true)}>
            Pour cet appareil
          </button>
          <button type="button" aria-pressed={!restricted} onClick={() => setOnlyDevice(false)}>
            Toutes les pièces
          </button>
        </div>
      ) : null}

      {categories?.length ? (
        <div role="group" aria-label="Catégories de pièces" className="chip-scroll">
          {chips.map((category) => (
            <button
              key={category.id ?? "all"}
              type="button"
              className="chip shrink-0 whitespace-nowrap"
              aria-pressed={open === category.id && (!searching || wanted !== null)}
              onClick={() => setWanted(category.id)}
            >
              {category.name}
            </button>
          ))}
        </div>
      ) : null}

      <label className="block">
        <span className="sr-only">Chercher une pièce</span>
        <input className="input" type="search" autoComplete="off" maxLength={60} placeholder="Chercher une pièce…" value={text} onChange={(event) => setText(event.target.value)} />
      </label>

      {parts && categories ? (
        shown.length ? (
          <ul className="max-h-60 divide-y divide-line overflow-y-auto rounded-lg border border-line bg-surface">
            {shown.map((part) => (
              <li key={part.id} className="flex items-center justify-between gap-3 px-3 py-2">
                <div className="min-w-0">
                  {open === null ? <p className="text-xs font-semibold uppercase tracking-wide text-blue-ink">{categoryName(part.categoryId)}</p> : null}
                  <p className="font-semibold leading-snug">{part.name}</p>
                  {partState(part) ? <p className="text-xs font-semibold">{partState(part)}</p> : null}
                  <p className="text-xs text-ink-muted">{details(part)}</p>
                </div>
                {action(part)}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-muted">
            {searching ? `Aucune pièce ne correspond à cette recherche${open === null ? "" : ` dans « ${categoryName(open)} »`}.` : "Aucune pièce ici."}
            {restricted ? " « Toutes les pièces » montre aussi celles des autres appareils." : ""}
          </p>
        )
      ) : (
        <p className="text-sm text-ink-muted">Chargement…</p>
      )}

      {footer && active !== null ? footer(active) : null}
    </div>
  );
}

export function StockText({ stock }: { stock: number }) {
  return stock === 0 ? <span className="font-bold text-red">Épuisée</span> : <>{stock} en stock</>;
}

// Une quantité réglée au doigt : − et +, sans clavier. `name` : la pièce, pour le lecteur d'écran.
export function Stepper({
  name,
  value,
  min = 1,
  max = 100,
  disabled = false,
  onChange,
}: {
  name: string;
  value: number;
  min?: number;
  max?: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  return (
    <>
      <button type="button" className="btn btn-secondary btn-small" disabled={disabled || value <= min} aria-label={`Une ${name} de moins`} onClick={() => onChange(value - 1)}>
        −
      </button>
      <span className="min-w-6 text-center font-bold tabular-nums">{value}</span>
      <button type="button" className="btn btn-secondary btn-small" disabled={disabled || value >= max} aria-label={`Une ${name} de plus`} onClick={() => onChange(value + 1)}>
        +
      </button>
    </>
  );
}
