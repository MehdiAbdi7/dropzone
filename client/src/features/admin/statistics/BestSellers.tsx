"use client";

import { useState } from "react";
import type { StatLine } from "@/features/admin/api/statisticsApi";
import { formatPrice } from "@/lib/format";
import { groupLines, LEVELS, NO_CATEGORY, type StatLevel, type StatRow } from "./statisticsView";

const profitText = (row: StatRow) => {
  if (row.unknownCostUnits === row.units) return "bénéfice inconnu";
  const missing = row.unknownCostUnits > 0 ? ` (${row.unknownCostUnits} sans prix d'achat)` : "";
  return `bénéfice ${formatPrice(row.profit)}${missing}`;
};

const sold = (units: number) => `vendu${units > 1 ? "s" : ""}`;

// Les meilleures ventes : par marque d'entrée (« iPhone ou Samsung ? »), ou par catégorie, série, modèle. Les trois
// premiers en podium, la suite en barres comparées au premier. `showProfit` : le code des prix d'achat a été tapé.
export default function BestSellers({ lines, showProfit }: { lines: StatLine[]; showProfit: boolean }) {
  const [level, setLevel] = useState<StatLevel>("brand");
  const [category, setCategory] = useState("");
  const [all, setAll] = useState(false);
  const categories = [...new Set(lines.map((line) => line.category ?? NO_CATEGORY))].sort((a, b) => a.localeCompare(b, "fr"));
  // Une catégorie choisie peut ne rien avoir sur la période suivante : on repart alors de toutes.
  const picked = categories.includes(category) ? category : "";
  const rows = groupLines(picked ? lines.filter((line) => (line.category ?? NO_CATEGORY) === picked) : lines, level);
  const top = rows[0]?.units ?? 0;

  return (
    <section aria-labelledby="best-title" className="space-y-3">
      <h2 id="best-title" className="text-xl">
        Meilleures ventes
      </h2>
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Classer par" className="segmented max-w-full overflow-x-auto">
          {LEVELS.map((item) => (
            <button key={item.key} type="button" aria-pressed={level === item.key} onClick={() => setLevel(item.key)}>
              {item.label}
            </button>
          ))}
        </div>
        <label className="sr-only" htmlFor="best-category">
          Catégorie
        </label>
        <select id="best-category" className="input w-full sm:w-auto" value={picked} onChange={(event) => setCategory(event.target.value)}>
          <option value="">Toutes les catégories</option>
          {categories.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>
      {rows.length === 0 ? (
        <p className="card p-4 text-ink-muted">Aucun article vendu sur cette période.</p>
      ) : (
        <ol className="grid gap-3 sm:grid-cols-3">
          {rows.slice(0, 3).map((row, index) => (
            <li key={row.key} className="card relative min-w-0 overflow-hidden p-4">
              <span aria-hidden className="absolute -right-1 -bottom-7 font-display text-8xl font-extrabold text-blue-ink opacity-10">
                {index + 1}
              </span>
              <span className="block text-xs font-bold text-blue-ink uppercase">N° {index + 1}</span>
              <span className="block font-display text-lg font-bold break-words">{row.label}</span>
              {row.detail ? <span className="block text-xs text-ink-muted">{row.detail}</span> : null}
              <span className="mt-2 block">
                <span className="font-display text-3xl font-extrabold">{row.units}</span> <span className="text-sm text-ink-muted">{sold(row.units)}</span>
              </span>
              <span className="block text-sm font-semibold tabular-nums">{formatPrice(row.revenue)}</span>
              {showProfit ? <span className="block text-xs text-ink-muted">{profitText(row)}</span> : null}
            </li>
          ))}
        </ol>
      )}
      {rows.length > 3 ? (
        <ol start={4} className="card divide-y divide-line">
          {(all ? rows : rows.slice(0, 10)).slice(3).map((row, index) => (
            <li key={row.key} className="p-3 text-sm">
              <div className="flex items-start justify-between gap-3">
                <span className="min-w-0 break-words">
                  <span className="font-semibold">
                    {index + 4}. {row.label}
                  </span>
                  {row.detail ? <span className="block text-xs text-ink-muted">{row.detail}</span> : null}
                </span>
                <span className="shrink-0 text-right tabular-nums">
                  <span className="block font-bold">
                    {row.units} {sold(row.units)}
                  </span>
                  <span className="block text-xs text-ink-muted">{formatPrice(row.revenue)}</span>
                  {showProfit ? <span className="block text-xs text-ink-muted">{profitText(row)}</span> : null}
                </span>
              </div>
              <span aria-hidden className="mt-1.5 block h-2 rounded-full bg-surface-2">
                <span className="stats-grow block h-full rounded-full" style={{ width: `${(row.units / top) * 100}%`, background: "var(--chart-1)" }} />
              </span>
            </li>
          ))}
        </ol>
      ) : null}
      {rows.length > 10 ? (
        <button type="button" className="btn btn-secondary btn-small" onClick={() => setAll(!all)}>
          {all ? "Voir les 10 premiers" : `Voir les ${rows.length}`}
        </button>
      ) : null}
    </section>
  );
}
