"use client";

import { useState } from "react";
import { axisTicks, niceMax, shortAmount } from "@/features/admin/dashboard/chartMath";
import { formatPrice } from "@/lib/format";
import { useElementWidth } from "@/lib/useElementWidth";
import { bestPoint, type TrendPoint } from "./statisticsView";

const MARGIN = { left: 48, right: 6, top: 10, bottom: 26 };

const plural = (count: number) => `${count} vente${count > 1 ? "s" : ""}`;

// Le graphique des ventes (16/12) : une barre par heure, par jour ou par mois, le montant vendu. Une seule série, donc une
// seule couleur et pas de légende. Sous le titre, une phrase dit le meilleur moment ; toucher une barre la remplace par
// son détail. Dessiné à la largeur réelle de la carte, comme les autres graphiques du back-office.
export default function SalesChart({ title, points, bestWord }: { title: string; points: TrendPoint[]; bestWord: string }) {
  const [active, setActive] = useState<number | null>(null);
  const [ref, width] = useElementWidth<HTMLDivElement>(640);
  const height = width < 480 ? 140 : 210;
  const plotHeight = height - MARGIN.top - MARGIN.bottom;
  const step = Math.max(width - MARGIN.left - MARGIN.right, 100) / Math.max(points.length, 1);
  const barWidth = Math.min(Math.max(step * 0.62, 3), 36);
  const max = niceMax(Math.max(0, ...points.map((point) => point.amount)));
  const base = MARGIN.top + plotHeight;
  const y = (amount: number) => base - (Math.max(amount, 0) / max) * plotHeight;
  // Un nom sous une barre sur deux, ou moins, pour qu'ils ne se chevauchent pas (48 px chacun).
  const every = Math.ceil(points.length / Math.max(Math.floor((width - MARGIN.left) / 44), 1));
  const best = bestPoint(points);
  const hovered = active === null ? null : (points[active] ?? null);
  const describe = (point: TrendPoint) => (point.count === 0 ? "aucune vente" : `${plural(point.count)} · ${formatPrice(point.amount)}`);

  return (
    <section aria-labelledby="sales-chart" className="card min-w-0 space-y-1 p-3 sm:px-5 sm:py-4">
      <h2 id="sales-chart" className="text-base sm:text-base">
        {title}
      </h2>
      {/* La phrase du meilleur moment, ou le détail de la barre touchée : même place, la carte ne saute pas. */}
      <p className="min-h-10 text-xs sm:min-h-6 sm:text-sm" role="status">
        {hovered ? (
          <>
            <span className="font-bold">{hovered.full.charAt(0).toUpperCase() + hovered.full.slice(1)}</span> : {describe(hovered)}
          </>
        ) : best ? (
          <>
            {bestWord} : <span className="font-bold text-blue-ink">{best.full.charAt(0).toLowerCase() + best.full.slice(1)}</span>, {formatPrice(best.amount)}
          </>
        ) : (
          <span className="text-ink-muted">Aucune vente sur cette période.</span>
        )}
      </p>
      <div ref={ref} onPointerLeave={() => setActive(null)}>
        <svg width={width} height={height} aria-hidden="true" className="block max-w-full touch-manipulation select-none">
          {axisTicks(max, false).map((tick) => (
            <g key={tick}>
              <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} stroke="var(--admin-line)" />
              <text x={MARGIN.left - 8} y={y(tick) + 4} textAnchor="end" fontSize={13} fill="var(--ink-muted)">
                {shortAmount(tick)}
              </text>
            </g>
          ))}
          {points.map((point, index) => {
            const x = MARGIN.left + step * (index + 0.5);
            const tall = base - y(point.amount);
            const radius = Math.min(4, barWidth / 2, tall);
            const lit = active === null ? point === best : active === index;
            return (
              <g key={point.key}>
                {tall > 0 ? (
                  // Arrondie en haut seulement : la barre est posée sur la ligne de base. Le meilleur moment est plein, les
                  // autres un peu plus clairs : l'œil le trouve tout de suite.
                  <path
                    className="stats-bar"
                    style={{ transformBox: "fill-box" }}
                    d={`M${x - barWidth / 2} ${base}v${-(tall - radius)}q0 ${-radius} ${radius} ${-radius}h${barWidth - 2 * radius}q${radius} 0 ${radius} ${radius}v${tall - radius}z`}
                    fill="var(--chart-1)"
                    opacity={lit ? 1 : 0.55}
                  />
                ) : null}
                {index % every === 0 ? (
                  <text x={x} y={height - 6} textAnchor="middle" fontSize={13} fill="var(--ink-muted)">
                    {point.label}
                  </text>
                ) : null}
                {/* Toute la colonne réagit, pas seulement la barre : facile à toucher au doigt. */}
                <rect x={x - step / 2} y={MARGIN.top} width={step} height={plotHeight} fill="transparent" onPointerEnter={() => setActive(index)} onClick={() => setActive(index)} />
              </g>
            );
          })}
        </svg>
      </div>
      {/* Dans une boîte cachée : un tableau seul ignore la largeur de « sr-only » et élargit la page sur téléphone. */}
      <div className="sr-only">
        <table>
          <caption>{title}</caption>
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
