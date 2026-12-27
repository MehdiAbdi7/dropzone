"use client";

import { useState } from "react";
import { swatchOf } from "@/config/colors";
import { useModelsQuery } from "@/features/admin/api/catalogApi";
import { CostInput } from "@/features/admin/costs/CostGuard";
import { useCanEdit } from "@/features/admin/ReadOnly";
import type { VariantDraft } from "../products/productDraft";
import { usePalette } from "../usePalette";
import { cellOf, COLOR_AXIS, fillRows, setRow, setStock, shared, tableRows, type TableFill, type TableRow } from "./tableRules";
import { axesOf, valuesOf } from "./accessoryVersions";
import { MODEL_AXIS } from "./modelGroups";

const digits = (text: string) => text.replace(/\D/g, "");
const plain = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

// Les versions en tableau (27/12, comme la maquette) : tout se tape sur place, le prix est celui de la ligne.
export default function AccessoryTable({ variants, onChange, onOpenRow }: { variants: VariantDraft[]; onChange: (next: VariantDraft[]) => void; onOpenRow: (row: TableRow) => void }) {
  const canEdit = useCanEdit();
  const palette = usePalette();
  const { data: models = [] } = useModelsQuery();
  const [search, setSearch] = useState("");
  const [fill, setFill] = useState<TableFill>({});
  // Les séries repliées ou dépliées à la main ; sinon, dépliées tant que la liste reste courte.
  const [toggled, setToggled] = useState<string[]>([]);
  // Sur téléphone, les nombres et les prix ne tiennent pas côte à côte.
  const [view, setView] = useState<"stock" | "price">("stock");

  const rows = tableRows(variants);
  const colors = valuesOf(variants, COLOR_AXIS);
  const columns = colors.length > 0 ? colors : [""];
  const rowAxes = axesOf(variants).filter((axis) => axis !== COLOR_AXIS);
  const words = plain(search).split(/\s+/).filter(Boolean);
  const shown = rows.filter((row) => words.every((word) => plain(row.label).includes(word)));
  const seriesOf = (row: TableRow) => models.find((model) => model.name === row.variants[0]!.options[MODEL_AXIS])?.series ?? "";
  const series = words.length === 0 && rowAxes.length === 1 && rowAxes[0] === MODEL_AXIS ? [...new Set(rows.map(seriesOf))] : [];
  const grouped = series.length > 1;
  const isOpen = (title: string) => (rows.length <= 12) !== toggled.includes(title);
  const count = (list: TableRow[], color: string) => list.reduce((sum, row) => sum + Number(cellOf(row, color)?.stock || 0), 0);

  function applyFill() {
    onChange(fillRows(variants, shown.map((row) => row.key), fill));
    setFill({});
  }

  const line = (row: TableRow) => (
    <tr key={row.key}>
      <th scope="row">
        <button type="button" className="acc-name" onClick={() => onOpenRow(row)} aria-label={`Détails : ${row.label}`}>
          {row.label}
        </button>
      </th>
      {columns.map((color) => {
        const stock = cellOf(row, color)?.stock ?? "";
        return (
          <td key={color} className="acc-n">
            <input
              className="acc-cell"
              aria-label={`Nombre : ${[row.label, color].filter(Boolean).join(", ")}`}
              inputMode="numeric"
              placeholder="0"
              disabled={!canEdit}
              value={stock === "0" ? "" : stock}
              onChange={(event) => onChange(setStock(variants, row.key, color, digits(event.target.value) || "0"))}
            />
          </td>
        );
      })}
      <td className="acc-p">
        <input
          className="acc-cell"
          aria-label={`Prix de vente : ${row.label}`}
          inputMode="numeric"
          disabled={!canEdit}
          placeholder={row.variants.some((variant) => variant.price !== row.variants[0]!.price) ? "…" : ""}
          value={shared(row, "price")}
          onChange={(event) => onChange(setRow(variants, row.key, { price: digits(event.target.value) }))}
        />
      </td>
      <td className="acc-p">
        <CostInput
          id={`acc-cost-${row.key}`}
          revealKey={`accessory:row:${row.key}`}
          className="acc-cell"
          value={shared(row, "purchasePrice")}
          onChange={(purchasePrice) => onChange(setRow(variants, row.key, { purchasePrice }))}
        />
      </td>
    </tr>
  );

  return (
    <div className="space-y-2">
      {canEdit && rows.length > 1 ? (
        <div className="acc-bar">
          {rows.length > 6 ? <input type="search" className="input acc-search" aria-label="Chercher" placeholder="Chercher : Pro Max, 17…" value={search} onChange={(event) => setSearch(event.target.value)} /> : null}
          <span className="text-sm font-semibold">Remplir {words.length > 0 ? `les ${shown.length} trouvées` : `les ${rows.length} lignes`}</span>
          <input className="input acc-fill" aria-label="Nombre pour les lignes montrées" inputMode="numeric" placeholder="Nombre" value={fill.stock ?? ""} onChange={(event) => setFill({ ...fill, stock: digits(event.target.value) })} />
          <input className="input acc-fill" aria-label="Prix de vente pour les lignes montrées" inputMode="numeric" placeholder="Vente" value={fill.price ?? ""} onChange={(event) => setFill({ ...fill, price: digits(event.target.value) })} />
          <div className="acc-fill flex items-center gap-1.5 text-sm text-ink-muted">
            <label htmlFor="acc-fill-cost">Achat</label>
            <CostInput id="acc-fill-cost" revealKey="accessory:fill" value={fill.purchasePrice ?? ""} onChange={(purchasePrice) => setFill({ ...fill, purchasePrice })} />
          </div>
          <button type="button" className="btn btn-secondary btn-small" disabled={!fill.stock && !fill.price && !fill.purchasePrice} onClick={applyFill}>
            Appliquer
          </button>
        </div>
      ) : null}

      <div role="group" aria-label="Colonnes du tableau" className="segmented sm:hidden">
        <button type="button" aria-pressed={view === "stock"} onClick={() => setView("stock")}>Nombre</button>
        <button type="button" aria-pressed={view === "price"} onClick={() => setView("price")}>Prix</button>
      </div>

      <div className="acc-box">
        <table className="acc-table" data-view={view}>
          <thead>
            <tr>
              <th scope="col">{rowAxes.join(" et ") || "Version"}</th>
              {columns.map((color) => (
                <th key={color} scope="col" className="acc-n">
                  {color ? <span className="acc-dot" style={{ background: swatchOf(color, palette) ?? "transparent" }} aria-hidden="true" /> : null}
                  {color || "Nombre"}
                </th>
              ))}
              <th scope="col" className="acc-p">Vente (DA)</th>
              <th scope="col" className="acc-p">Achat (DA)</th>
            </tr>
          </thead>
          <tbody>
            {grouped
              ? series.map((title) => {
                  const list = rows.filter((row) => seriesOf(row) === title);
                  const open = isOpen(title);
                  return [
                    <tr key={title || "sans"} className="acc-series">
                      <th scope="row">
                        <button type="button" className="acc-name" aria-expanded={open} onClick={() => setToggled(toggled.includes(title) ? toggled.filter((one) => one !== title) : [...toggled, title])}>
                          {open ? "▾" : "▸"} {title || "Sans série"} <small>({list.length})</small>
                        </button>
                      </th>
                      {columns.map((color) => (
                        <td key={color} className="acc-n">{open ? "" : count(list, color)}</td>
                      ))}
                      <td className="acc-p" />
                      <td className="acc-p" />
                    </tr>,
                    ...(open ? list.map(line) : []),
                  ];
                })
              : shown.map(line)}
          </tbody>
        </table>
      </div>
      {shown.length === 0 ? <p className="text-sm text-ink-muted">Rien de trouvé.</p> : null}
    </div>
  );
}
