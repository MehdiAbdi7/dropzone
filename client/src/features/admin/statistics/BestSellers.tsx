"use client";

import { useState } from "react";
import type { HistoryOrder } from "@/features/admin/api/historyApi";
import type { StatLine } from "@/features/admin/api/statisticsApi";
import { useCostReveal } from "@/features/admin/costs/CostGuard";
import { PROFIT_KEY } from "@/features/admin/history/historyStats";
import { dayText, TYPE_SHORT } from "@/features/admin/history/HistoryOrders";
import EditDialog from "@/features/admin/products/EditDialog";
import { formatPrice } from "@/lib/format";
import { LEVELS, NO_CATEGORY, rankLines, type StatLevel, type StatRow, type StatSort } from "./statisticsView";

const PAGE = 20;
const SORTS: { key: StatSort; label: string }[] = [
  { key: "units", label: "Quantité" },
  { key: "revenue", label: "Montant" },
  { key: "profit", label: "Bénéfice" },
];

const profitText = (row: StatRow) => {
  if (row.unknownCostUnits === row.units) return "bénéfice inconnu";
  const missing = row.unknownCostUnits > 0 ? ` (hors ${row.unknownCostUnits} sans prix d'achat)` : "";
  return `bénéfice ${formatPrice(row.profit)}${missing}`;
};

// Les titres de la fenêtre de tri : gros et tous pareils, avec un trait bleu pour les repérer d'un coup d'œil.
const TITLE = "mb-2 block border-l-4 border-blue pl-2 font-display text-lg font-extrabold text-ink";

const unique = (names: string[]) => [...new Set(names)].sort((a, b) => a.localeCompare(b, "fr"));

// Ce qui se vend le plus (refait le 16/12). Sur la page : les 5 premiers modèles, et combien de neufs et d'occasions. « Voir
// tout » ouvre la liste entière dans une fenêtre, avec « Trier et filtrer » ; toucher une ligne montre qui a acheté.
export default function BestSellers({
  lines,
  orders,
  onOpen,
  split,
}: {
  lines: StatLine[];
  orders: HistoryOrder[];
  onOpen: (id: number) => void;
  split: { new: number; used: number };
}) {
  const showProfit = useCostReveal(PROFIT_KEY).visible;
  const [open, setOpen] = useState(false);
  const [sorting, setSorting] = useState(false);
  const [level, setLevel] = useState<StatLevel>("model");
  const [sort, setSort] = useState<StatSort>("units");
  const [category, setCategory] = useState("");
  const [brand, setBrand] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [selected, setSelected] = useState<StatRow | null>(null);


  const categoryOf = (line: StatLine) => line.category ?? NO_CATEGORY;
  // Un filtre choisi peut ne rien avoir sur la période suivante : on repart alors de « Toutes ».
  const categories = unique(lines.map(categoryOf));
  const pickedCategory = categories.includes(category) ? category : "";
  const inCategory = pickedCategory ? lines.filter((line) => categoryOf(line) === pickedCategory) : lines;
  const brands = unique(inCategory.flatMap((line) => line.brand ?? []));
  const pickedBrand = brands.includes(brand) ? brand : "";
  const filtered = pickedBrand ? inCategory.filter((line) => line.brand === pickedBrand) : inCategory;
  // Le bénéfice caché, on ne trie pas dessus.
  const sorts = SORTS.filter((item) => showProfit || item.key !== "profit");
  const sorted = sorts.some((item) => item.key === sort) ? sort : "units";
  const rows = rankLines(filtered, level, sorted);
  const sales = selected ? orders.filter((order) => selected.orderIds.includes(order.id)) : [];
  // Chaque nouveau choix repart du haut de la liste.
  const choose = (apply: () => void) => {
    apply();
    setShown(PAGE);
  };
  // Ce qui est choisi, en une ligne, à côté du bouton « Trier ».
  const summary = [LEVELS.find((item) => item.key === level)?.label, `par ${sorts.find((item) => item.key === sorted)?.label.toLowerCase()}`, pickedCategory, pickedBrand].filter(Boolean).join(" · ");
  const sortBar = (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <button type="button" className="btn btn-secondary btn-small" onClick={() => setSorting(true)}>
        Trier et filtrer
      </button>
      <p className="text-sm text-ink-muted">{summary}</p>
    </div>
  );
  const close = () => {
    setOpen(false);
    setSelected(null);
  };

  return (
    <section aria-labelledby="best-sellers" className="card flex min-w-0 flex-col gap-3 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="best-sellers" className="text-lg">
            Ce qui se vend le plus
          </h2>
          <p className="text-sm text-ink-muted">
            {split.new} neuf{split.new > 1 ? "s" : ""} et {split.used} occasion{split.used > 1 ? "s" : ""} vendus
          </p>
        </div>
        {lines.length > 0 ? (
          <button type="button" className="btn btn-secondary btn-small" onClick={() => setOpen(true)}>
            Voir tout
          </button>
        ) : null}
      </div>
      {lines.length === 0 ? (
        <p className="text-ink-muted">Aucun article vendu sur cette période.</p>
      ) : (
        <Ranking
          rows={rankLines(lines, "model", "units").slice(0, 5)}
          showProfit={false}
          compact
          onPick={(row) => {
            setLevel("model");
            setSelected(row);
            setOpen(true);
          }}
        />
      )}

      <EditDialog open={open} title={selected ? selected.label : "Ce qui se vend le plus"} size="md" onClose={close} closeLabel="Fermer">
        {selected ? (
          <>
            <button type="button" className="btn btn-secondary btn-small" onClick={() => setSelected(null)}>
              ← Retour au classement
            </button>
            <ul className="space-y-2">
              {sales.map((order) => (
                <li key={order.id}>
                  <button
                    type="button"
                    onClick={() => {
                      close();
                      onOpen(order.id);
                    }}
                    className="block w-full rounded-lg bg-surface-2 px-3 py-2 text-left"
                  >
                    <span className="block font-semibold">{order.fullName}</span>
                    <span className="block text-sm">{order.phone}</span>
                    <span className="block text-sm text-ink-muted">
                      <span className="font-semibold text-blue-ink">{order.reference}</span> · {dayText(order.saleDate ?? order.businessDate)} · {TYPE_SHORT[order.type]}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
            {sortBar}
            <Ranking rows={rows.slice(0, shown)} showProfit={showProfit} onPick={setSelected} />
            {rows.length > shown ? (
              <button type="button" className="btn btn-secondary btn-small" onClick={() => setShown(shown + PAGE)}>
                Voir plus ({rows.length - shown})
              </button>
            ) : null}
          </>
        )}
      </EditDialog>

      {/* La fenêtre de tri : chaque choix s'applique tout de suite à la liste derrière. */}
      <EditDialog open={sorting} title="Trier et filtrer" size="sm" onClose={() => setSorting(false)} closeLabel="Terminé">
        <Choice label="Classer" items={LEVELS} value={level} onChange={(next) => choose(() => setLevel(next as StatLevel))} />
        <Choice label="Trier par" items={sorts} value={sorted} onChange={(next) => choose(() => setSort(next as StatSort))} />
        {categories.length > 1 ? <Choice label="Catégorie" items={all(categories)} value={pickedCategory} onChange={(next) => choose(() => setCategory(next))} /> : null}
        {brands.length > 1 ? <Choice label="Marque" items={all(brands)} value={pickedBrand} onChange={(next) => choose(() => setBrand(next))} /> : null}
      </EditDialog>
    </section>
  );
}

// `compact` : la version de la page, une ligne par article avec une barre proportionnelle au premier.
function Ranking({ rows, showProfit, onPick, compact = false }: { rows: StatRow[]; showProfit: boolean; onPick: (row: StatRow) => void; compact?: boolean }) {
  if (compact) {
    const top = Math.max(1, ...rows.map((row) => row.units));
    return (
      <ol className="space-y-1">
        {rows.map((row, index) => (
          <li key={row.key}>
            <button type="button" onClick={() => onPick(row)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-surface-2">
              <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-surface-2 font-display font-extrabold text-blue-ink tabular-nums">
                {index + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 font-bold break-words">{row.label}</span>
                  <span className="shrink-0 font-extrabold tabular-nums">
                    {row.units} vendu{row.units > 1 ? "s" : ""}
                  </span>
                </span>
                <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                  <span className="stats-grow block h-full rounded-full bg-blue" style={{ width: `${(row.units / top) * 100}%` }} />
                </span>
                <span className="mt-0.5 block text-sm text-ink-muted tabular-nums">{formatPrice(row.revenue)}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    );
  }
  return (
    <ol className="divide-y divide-line">
      {rows.map((row, index) => (
        <li key={row.key}>
          <button type="button" onClick={() => onPick(row)} className="flex w-full items-start gap-2 py-2 text-left">
            <span aria-hidden className="w-7 shrink-0 font-display font-extrabold text-blue-ink tabular-nums">
              {index + 1}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold break-words">{row.label}</span>
              {row.detail ? <span className="block text-sm text-ink-muted">{row.detail}</span> : null}
              <span className="block tabular-nums">
                <span className="font-extrabold">
                  {row.units} vendu{row.units > 1 ? "s" : ""}
                </span>{" "}
                <span className="whitespace-nowrap text-ink-muted">· {formatPrice(row.revenue)}</span>
              </span>
              {showProfit ? <span className="block text-sm text-ink-muted">{profitText(row)}</span> : null}
            </span>
            <span aria-hidden className="text-blue-ink">›</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

const all = (names: string[]) => [{ key: "", label: "Toutes" }, ...names.map((name) => ({ key: name, label: name }))];

// Un choix par ligne, en liste déroulante : quel que soit le nombre d'options ou la longueur des noms, rien ne passe
// à la ligne.
function Choice({ label, items, value, onChange }: { label: string; items: { key: string; label: string }[]; value: string; onChange: (key: string) => void }) {
  return (
    <label className="block">
      <span className={TITLE}>{label}</span>
      <select className="input w-full" value={value} onChange={(event) => onChange(event.target.value)}>
        {items.map((item) => (
          <option key={item.key} value={item.key}>
            {item.label}
          </option>
        ))}
      </select>
    </label>
  );
}
