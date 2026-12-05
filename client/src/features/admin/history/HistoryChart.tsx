"use client";

import { useState } from "react";
import { axisTicks, niceMax, shortAmount } from "@/features/admin/dashboard/chartMath";
import { formatPrice } from "@/lib/format";
import { useElementWidth } from "@/lib/useElementWidth";
import type { ChartPoint } from "./historyStats";

// Le graphique de l'argent encaissé (06/12) : une barre par jour du mois, ou par mois de l'année. Dessiné à la main en
// SVG à la largeur réelle de la carte, comme celui du tableau de bord (ActivityChart) : le texte garde sa taille sur
// téléphone. Un toucher ou le survol d'une barre affiche son montant ; un tableau caché donne les chiffres aux lecteurs
// d'écran.
const MARGIN = { left: 44, right: 6, top: 10, bottom: 26 };

export default function HistoryChart({ points, title }: { points: ChartPoint[]; title: string }) {
  const [active, setActive] = useState<number | null>(null);
  const [wrapRef, width] = useElementWidth<HTMLDivElement>(640);
  const height = width < 480 ? 200 : 240;
  const plotWidth = Math.max(width - MARGIN.left - MARGIN.right, 100);
  const plotHeight = height - MARGIN.top - MARGIN.bottom;
  const max = niceMax(Math.max(0, ...points.map((point) => point.value)));
  const step = points.length > 0 ? plotWidth / points.length : plotWidth;
  const barWidth = Math.min(step * 0.62, 36);
  // Les noms sous l'axe : les mois, un sur deux sur téléphone (« janv. févr. » se toucheraient) ; pour un mois, un jour
  // sur 5 sur téléphone, un sur 2 sinon. Le premier est toujours nommé.
  const every = points.length <= 12 ? (width < 560 ? 2 : 1) : width < 640 ? 5 : 2;
  const y = (value: number) => MARGIN.top + plotHeight - (Math.max(value, 0) / max) * plotHeight;
  const centerOf = (index: number) => MARGIN.left + step * (index + 0.5);
  const total = points.reduce((sum, point) => sum + point.value, 0);
  const hovered = active === null ? null : points[active];

  return (
    <section aria-labelledby="history-chart" className="card min-w-0 space-y-3 p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="history-chart" className="text-lg">
          {title}
        </h2>
        <p className="text-sm text-ink-muted" role="status">
          {hovered ? `${hovered.label} : ${formatPrice(hovered.value)}` : `${formatPrice(total)} en tout`}
        </p>
      </div>
      <div ref={wrapRef} onPointerLeave={() => setActive(null)}>
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" className="block max-w-full touch-manipulation select-none">
          {axisTicks(max, false).map((tick) => (
            <g key={tick}>
              <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} stroke="var(--admin-line)" strokeWidth={1} />
              <text x={MARGIN.left - 6} y={y(tick) + 4} textAnchor="end" fontSize={11} fill="var(--ink-muted)">
                {shortAmount(tick)}
              </text>
            </g>
          ))}
          {points.map((point, index) => {
            const top = y(point.value);
            const dimmed = active !== null && active !== index;
            return (
              <g key={point.key}>
                {point.value > 0 ? (
                  <rect
                    x={centerOf(index) - barWidth / 2}
                    y={top}
                    width={barWidth}
                    height={MARGIN.top + plotHeight - top}
                    rx={Math.min(4, barWidth / 2)}
                    fill="var(--blue)"
                    opacity={dimmed ? 0.35 : 1}
                  />
                ) : (
                  <rect x={centerOf(index) - barWidth / 2} y={MARGIN.top + plotHeight - 2} width={barWidth} height={2} rx={1} fill="var(--admin-line)" />
                )}
                {index % every === 0 ? (
                  <text x={centerOf(index)} y={height - 8} textAnchor="middle" fontSize={11} fill={active === index ? "var(--ink)" : "var(--ink-muted)"}>
                    {point.label}
                  </text>
                ) : null}
                {/* Toute la hauteur de la colonne réagit, pour qu'un jour sans barre se touche aussi. */}
                <rect
                  x={centerOf(index) - step / 2}
                  y={MARGIN.top}
                  width={step}
                  height={plotHeight}
                  fill="transparent"
                  onPointerEnter={() => setActive(index)}
                  onClick={() => setActive(index)}
                  style={{ cursor: "pointer" }}
                />
              </g>
            );
          })}
        </svg>
      </div>
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>
          {points.map((point) => (
            <tr key={point.key}>
              <th scope="row">{point.label}</th>
              <td>{formatPrice(point.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
