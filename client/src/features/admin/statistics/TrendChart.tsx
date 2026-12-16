"use client";

import { useState } from "react";
import { axisTicks, niceMax, shortAmount } from "@/features/admin/dashboard/chartMath";
import { formatPrice } from "@/lib/format";
import { useElementWidth } from "@/lib/useElementWidth";
import type { TrendPoint } from "./statisticsView";

const MARGIN = { left: 52, right: 8, top: 12, bottom: 28 };

type Measure = "amount" | "count" | "collected";
const MEASURES: { key: Measure; label: string }[] = [
  { key: "amount", label: "Vendu" },
  { key: "count", label: "Nombre" },
  { key: "collected", label: "Encaissé" },
];

// L'évolution : une barre par jour (ou par mois) : montant vendu, nombre de ventes ou argent encaissé. Une seule série, donc une seule
// couleur et pas de légende. Dessiné à la largeur réelle de la carte, comme les autres graphiques du back-office.
export default function TrendChart({ points }: { points: TrendPoint[] }) {
  const [measure, setMeasure] = useState<Measure>("amount");
  const money = measure !== "count";
  const [active, setActive] = useState<number | null>(null);
  const [ref, width] = useElementWidth<HTMLDivElement>(640);
  const height = width < 480 ? 210 : 280;
  const plotHeight = height - MARGIN.top - MARGIN.bottom;
  const step = Math.max(width - MARGIN.left - MARGIN.right, 100) / Math.max(points.length, 1);
  const barWidth = Math.min(Math.max(step - 2, 2), 34);
  const value = (point: TrendPoint) => point[measure];
  const max = niceMax(Math.max(0, ...points.map(value)));
  const base = MARGIN.top + plotHeight;
  const y = (amount: number) => base - (Math.max(amount, 0) / max) * plotHeight;
  const every = Math.ceil(points.length / Math.max(Math.floor(width / 48), 1));
  const hovered = active === null ? null : (points[active] ?? null);
  const describe = (point: TrendPoint) => `${point.count} vente${point.count > 1 ? "s" : ""} · vendu ${formatPrice(point.amount)} · encaissé ${formatPrice(point.collected)}`;

  return (
    <section aria-labelledby="trend-title" className="card h-full min-w-0 space-y-3 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="trend-title" className="text-lg">
          Évolution des ventes
        </h2>
        <div role="group" aria-label="Mesure" className="segmented">
          {MEASURES.map((item) => (
            <button key={item.key} type="button" aria-pressed={measure === item.key} onClick={() => setMeasure(item.key)}>
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <p className="min-h-5 text-sm text-ink-muted" role="status">
        {hovered ? `${hovered.full} : ${describe(hovered)}` : "Ventes hors réparations, livraison comprise. Touche une barre pour le détail."}
      </p>
      <div ref={ref} onPointerLeave={() => setActive(null)}>
        <svg width={width} height={height} aria-hidden="true" className="block max-w-full touch-manipulation select-none">
          {axisTicks(max, !money).map((tick) => (
            <g key={tick}>
              <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} stroke="var(--admin-line)" />
              <text x={MARGIN.left - 8} y={y(tick) + 4} textAnchor="end" fontSize={14} fill="var(--ink-muted)">
                {shortAmount(tick)}
              </text>
            </g>
          ))}
          {points.map((point, index) => {
            const x = MARGIN.left + step * (index + 0.5);
            const tall = base - y(value(point));
            const radius = Math.min(4, barWidth / 2, tall);
            return (
              <g key={point.key}>
                {tall > 0 ? (
                  // Arrondie en haut seulement : la barre est posée sur la ligne de base.
                  <path
                    className="stats-bar"
                    style={{ transformBox: "fill-box" }}
                    d={`M${x - barWidth / 2} ${base}v${-(tall - radius)}q0 ${-radius} ${radius} ${-radius}h${barWidth - 2 * radius}q${radius} 0 ${radius} ${radius}v${tall - radius}z`}
                    fill="var(--chart-1)"
                    opacity={active === null || active === index ? 1 : 0.35}
                  />
                ) : null}
                {index % every === 0 ? (
                  <text x={x} y={height - 6} textAnchor="middle" fontSize={14} fill="var(--ink-muted)">
                    {point.label}
                  </text>
                ) : null}
                {/* Toute la colonne réagit, pas seulement la barre. */}
                <rect x={x - step / 2} y={MARGIN.top} width={step} height={plotHeight} fill="transparent" onPointerEnter={() => setActive(index)} onClick={() => setActive(index)} />
              </g>
            );
          })}
        </svg>
      </div>
      {/* Dans une boîte cachée : un tableau seul ignore la largeur de « sr-only » et élargit la page sur téléphone. */}
      <div className="sr-only">
      <table>
        <caption>Évolution des ventes</caption>
        <tbody>
          {points.map((point) => (
            <tr key={point.key}>
              <th scope="row">{point.full}</th>
              <td>{describe(point)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </section>
  );
}
