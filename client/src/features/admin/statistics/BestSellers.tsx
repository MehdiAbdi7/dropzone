"use client";

import ConditionBadge, { ConditionDot } from "@/features/admin/ui/ConditionBadge";
import { useState } from "react";
import type { StatLine } from "@/features/admin/api/statisticsApi";
import { formatPrice } from "@/lib/format";
import {
  choicesAt,
  inPath,
  PATH,
  pathAbove,
  rankLevel,
  rankLines,
  type PathLevel,
  type StatCondition,
  type StatLevel,
  type StatPath,
  type StatRow,
} from "./statisticsView";

const ALL = "";

// Les listes déroulantes, du plus large au plus fin, et ce qu'elles disent quand rien n'est choisi.
const SELECTS: Record<PathLevel, { label: string; all: string }> = {
  category: { label: "Catégorie", all: "Toutes" },
  brand: { label: "Marque", all: "Toutes" },
  series: { label: "Série", all: "Toutes" },
  model: { label: "Modèle", all: "Tous" },
};

// Le titre du classement, selon le niveau classé.
const RANKED: Record<StatLevel, string> = {
  category: "Les catégories",
  brand: "Les marques",
  series: "Les séries",
  model: "Les modèles",
  variant: "Les variantes",
};

const CONDITIONS: { key: StatCondition; label: string }[] = [
  { key: "all", label: "Tout" },
  { key: "new", label: "Neufs" },
  { key: "refurbished", label: "Occasions" },
];

type Sort = "units" | "revenue";
const SORTS: { key: Sort; label: string }[] = [
  { key: "units", label: "Par quantité" },
  { key: "revenue", label: "Par argent" },
];

// Les premières lignes montrées ; « Voir tout » montre les autres.
const FIRST = 8;

const sold = (count: number) => `${count} vendu${count > 1 ? "s" : ""}`;

// Ce qui se vend le plus (refait le 16/12, demande de Mehdi) : un classement qu'on resserre pas à pas. Rien de choisi : les
// catégories. Une catégorie : ses marques (Samsung contre Apple en téléphones, sans les PC ni les accessoires). Une marque :
// ses séries ; une série : ses modèles ; un modèle : ses variantes. Toucher une ligne descend d'un niveau. Pour chaque ligne,
// combien d'articles vendus et l'argent qu'ils ont rapporté ; on classe par l'un ou l'autre.
export default function BestSellers({ lines }: { lines: StatLine[] }) {
  const [path, setPath] = useState<StatPath>({});
  const [condition, setCondition] = useState<StatCondition>("all");
  const [sort, setSort] = useState<Sort>("units");
  const [all, setAll] = useState(false);

  const level = rankLevel(path);
  const kept = inPath(lines, path, condition);
  const rows = rankLines(kept, level, sort);
  const units = kept.reduce((sum, line) => sum + line.units, 0);
  const revenue = kept.reduce((sum, line) => sum + line.revenue, 0);
  const shown = all ? rows : rows.slice(0, FIRST);

  // Un choix efface ceux d'en dessous : une série d'Apple n'a pas de sens sous Samsung.
  function choose(at: PathLevel, value: string) {
    setPath(value === ALL ? pathAbove(path, at) : { ...pathAbove(path, at), [at]: value });
    setAll(false);
  }

  // Toucher une ligne la choisit, et le classement descend d'un niveau.
  const drill = level === "variant" ? undefined : (row: StatRow) => choose(level, row.label);

  return (
    <section aria-labelledby="best-sellers" className="card min-w-0 space-y-4 p-4 sm:p-5">
      <div>
        <h2 id="best-sellers" className="text-base">
          Ce qui se vend le plus
        </h2>
        <p className="text-sm text-ink-muted">
          <span className="font-bold text-ink">
            {units} article{units > 1 ? "s" : ""} {units > 1 ? "vendus" : "vendu"}
          </span>{" "}
          · {formatPrice(revenue)}
        </p>
      </div>

      {/* Chaque liste attend celle d'au-dessus : on ne choisit une série qu'une fois la marque choisie. */}
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {PATH.map((at, index) => {
          const ready = PATH.slice(0, index).every((above) => path[above] !== undefined);
          return (
            <label key={at} className="flex min-w-0 flex-col gap-1">
              <span className="text-sm font-semibold text-ink-muted">{SELECTS[at].label}</span>
              <select className="admin-select w-full disabled:opacity-50" value={path[at] ?? ALL} disabled={!ready} onChange={(event) => choose(at, event.target.value)}>
                <option value={ALL}>{SELECTS[at].all}</option>
                {ready
                  ? choicesAt(lines, path, at, condition).map((choice) => (
                      <option key={choice} value={choice}>
                        {choice}
                      </option>
                    ))
                  : null}
              </select>
            </label>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div role="group" aria-label="Neufs ou occasions" className="segmented">
          {CONDITIONS.map((item) => (
            <button key={item.key} type="button" aria-pressed={condition === item.key} onClick={() => setCondition(item.key)}>
              {item.key === "all" ? null : <ConditionDot condition={item.key} />}
              {item.label}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Classer" className="segmented">
          {SORTS.map((item) => (
            <button key={item.key} type="button" aria-pressed={sort === item.key} onClick={() => setSort(item.key)}>
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <h3 className="font-bold">
          {RANKED[level]}
          {drill && rows.length > 0 ? <span className="font-normal text-ink-muted"> · touche une ligne pour le détail</span> : null}
        </h3>
        {rows.length === 0 ? <p className="text-ink-muted">Rien de vendu avec ces choix sur cette période.</p> : <Ranking rows={shown} sort={sort} onPick={drill} />}
        {rows.length > FIRST ? (
          <button type="button" className="btn btn-secondary btn-small" onClick={() => setAll(!all)}>
            {all ? "Voir moins" : `Voir tout (${rows.length})`}
          </button>
        ) : null}
      </div>
    </section>
  );
}

// Une ligne par article : le rang, le nom, une barre proportionnelle au premier, puis le chiffre du classement en gras et
// l'autre dessous.
function Ranking({ rows, sort, onPick }: { rows: StatRow[]; sort: Sort; onPick?: (row: StatRow) => void }) {
  const top = Math.max(1, ...rows.map((row) => row[sort]));
  return (
    <ol className="space-y-1">
      {rows.map((row, index) => {
        const content = (
          <>
            <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-surface-2 font-display font-extrabold text-blue-ink tabular-nums">
              {index + 1}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 font-bold break-words">
                  {row.label} {row.condition ? <ConditionBadge condition={row.condition} /> : null}
                </span>
                <span className="shrink-0 font-extrabold tabular-nums">{sort === "units" ? sold(row.units) : formatPrice(row.revenue)}</span>
              </span>
              <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                <span className="stats-grow block h-full rounded-full bg-blue" style={{ width: `${(row[sort] / top) * 100}%` }} />
              </span>
              <span className="mt-0.5 block text-sm text-ink-muted tabular-nums">{sort === "units" ? formatPrice(row.revenue) : sold(row.units)}</span>
            </span>
            {onPick ? (
              <span aria-hidden className="shrink-0 text-lg text-ink-muted">
                ›
              </span>
            ) : null}
          </>
        );
        return (
          <li key={row.key}>
            {onPick ? (
              <button type="button" onClick={() => onPick(row)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-surface-2">
                {content}
              </button>
            ) : (
              <div className="flex items-center gap-3 px-2 py-2">{content}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
