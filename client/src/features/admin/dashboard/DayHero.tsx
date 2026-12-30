"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { ChartIcon } from "@/components/ui/icons";
import type { OverviewDays } from "@/features/admin/api/overviewApi";
import { useIsOwner } from "@/features/admin/AdminRoleContext";
import { Cost, useCosts } from "@/features/admin/costs/CostGuard";
import { formatAmount, formatPrice } from "@/lib/format";
import { useElementSize } from "@/lib/useElementWidth";
import {
  axisTicks,
  curvePath,
  HOUR_LABEL_EVERY,
  hourAxisLabel,
  labelEvery,
  METRICS,
  metricValue,
  niceMax,
  periodLabel,
  pointLabel,
  shortAmount,
  shortDayLabel,
  totalOf,
  untilNow,
  type Metric,
  type OverviewPoint,
} from "./chartMath";
import { versusYesterday } from "./dashboardRules";

// Le cœur du tableau de bord (23/12) : le chiffre d'AUJOURD'HUI, comparé à hier, et sa courbe en tube de néon.
// Les quatre onglets du haut changent à la fois le chiffre et la courbe (ils remplacent trois tuiles et une liste déroulante) ;
// la période ne change que la courbe. Dessiné à la main en SVG, à la taille réelle du bloc (`useElementSize`, 1 unité =
// 1 pixel) : le texte garde sa taille sur téléphone. Au survol, au toucher ou au clavier, un point affiche son détail ; un
// tableau caché (`sr-only`) donne les mêmes chiffres aux lecteurs d'écran.

// Le déblocage du bénéfice (27/11) : le chiffre du jour, le total et la courbe se débloquent ensemble.
const PROFIT_KEY = "dashboard:profit";
const MARGIN = { left: 46, right: 14, top: 14, bottom: 28 };
// Le premier et le dernier point ne touchent pas le bord : leur nom, centré dessous, serait coupé.
const EDGE = 18;
// Sous cette largeur (téléphone), les jours s'écrivent « 14/11 » : « sam. 14 » toucherait son voisin.
const COMPACT_BELOW = 480;
const PERIODS: { days: OverviewDays; label: string }[] = [
  { days: 1, label: "Auj." },
  { days: 7, label: "7 j" },
  { days: 30, label: "Ce mois" },
];

const dayMonth = (date: string) => date.slice(8, 10) + "/" + date.slice(5, 7);
const TREND_TONE = { "-1": "red", "0": "muted", "1": "green" } as const;

export default function DayHero({
  today,
  yesterday,
  series,
  days,
  onDays,
  profitUnknown,
  loading,
}: {
  // Les deux derniers jours, quelle que soit la période de la courbe.
  today: OverviewPoint | undefined;
  yesterday: OverviewPoint | undefined;
  series: OverviewPoint[] | undefined;
  days: OverviewDays;
  onDays: (days: OverviewDays) => void;
  profitUnknown: number;
  loading: boolean;
}) {
  const [metric, setMetric] = useState<Metric>("sales");
  const [active, setActive] = useState<number | null>(null);
  const id = useId();
  const owner = useIsOwner();
  // Le bénéfice permet de retrouver le prix d'achat : tant que le code n'est pas tapé (27/11), la courbe ne montre rien (le
  // dessin reste, vide, pour que sa taille ne saute pas au déverrouillage) et propose le code.
  const { isVisible, reveal } = useCosts();
  const locked = metric === "profit" && !isVisible(PROFIT_KEY);
  const [box, { width, height }] = useElementSize<HTMLDivElement>({ width: 640, height: 240 });

  const config = METRICS.find((item) => item.key === metric) ?? METRICS[0];
  const all = series ?? [];
  const points = locked ? [] : untilNow(all, new Date());
  const max = niceMax(Math.max(0, ...points.map((point) => metricValue(point, metric))));
  const total = totalOf(points, metric);
  const show = (value: number) => (config.money ? formatPrice(value) : `${value} commande${value > 1 ? "s" : ""}`);

  const floor = Math.max(height - MARGIN.bottom, MARGIN.top + 40);
  const y = (value: number) => floor - (Math.max(value, 0) / max) * (floor - MARGIN.top);
  const step = (width - MARGIN.left - MARGIN.right - 2 * EDGE) / Math.max(all.length - 1, 1);
  const x = (index: number) => MARGIN.left + EDGE + step * index;
  const spots = points.map((point, index) => ({ x: x(index), y: y(metricValue(point, metric)) }));
  const line = curvePath(spots);
  const last = spots.at(-1);
  const compact = width < COMPACT_BELOW;
  const dayText = (point: OverviewPoint) =>
    point.hour !== undefined ? hourAxisLabel(point.hour) : days <= 7 && !compact ? shortDayLabel(point.date) : dayMonth(point.date);
  const labelled = (point: OverviewPoint, index: number) =>
    point.hour !== undefined ? point.hour % (HOUR_LABEL_EVERY * (compact ? 2 : 1)) === 0 : index % labelEvery(days) === 0;

  const change = today && yesterday && !locked ? versusYesterday(today[metric], yesterday[metric], show) : null;
  const figure = today ? (config.money ? formatAmount(today[metric]) : String(today[metric])) : "…";
  const guarded = (content: string) => (metric === "profit" ? <Cost label="Bénéfice" id={PROFIT_KEY}>{content}</Cost> : content);
  const hovered = active !== null ? points[active] : undefined;

  return (
    <section aria-labelledby={`${id}-titre`} className="card day-hero">
      <div className="flex items-start justify-between gap-3">
        <div role="group" aria-label="Ce que le tableau de bord montre" className="segmented min-w-0 shrink">
          {METRICS.filter((item) => item.key !== "profit" || owner).map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={metric === item.key}
              onClick={() => {
                setActive(null);
                setMetric(item.key);
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
        <Link href="/admin/statistiques" className="btn btn-secondary head-btn day-stats" title="Statistiques">
          <ChartIcon size={18} />
          <span>Statistiques</span>
        </Link>
      </div>

      <div className="day-total">
        <h2 id={`${id}-titre`} className="text-base">
          {config.label} aujourd&apos;hui
        </h2>
        <p className="day-figure">
          {guarded(figure)}
          {config.money ? <span className="day-unit">DA</span> : null}
        </p>
        {change ? (
          <p className="tone-pill" data-tone={TREND_TONE[change.trend]}>
            {change.text}
          </p>
        ) : null}
      </div>

      <div className="day-period">
        <p className="text-sm text-ink-muted first-letter:uppercase">
          {periodLabel(days)} : <span className="font-bold whitespace-nowrap text-ink tabular-nums">{loading ? "…" : guarded(show(total))}</span>
        </p>
        <div role="group" aria-label="Période de la courbe" className="segmented">
          {PERIODS.map((period) => (
            <button
              key={period.days}
              type="button"
              aria-pressed={days === period.days}
              onClick={() => {
                setActive(null);
                onDays(period.days);
              }}
            >
              {period.label}
            </button>
          ))}
        </div>
      </div>

      <div ref={box} className="day-chart" onPointerLeave={() => setActive(null)}>
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`${config.label} ${days === 1 ? "par heure aujourd'hui" : `par jour ${periodLabel(days)}`} : ${locked ? "masqué" : show(total)}`}
          // `max-w-full` : avant la première mesure (640 px), la courbe élargissait la page sur téléphone (30/12).
          className="absolute inset-0 max-w-full touch-manipulation overflow-visible select-none"
        >
          <defs>
            <linearGradient id={`${id}-aire`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--blue)" stopOpacity={0.34} />
              <stop offset="1" stopColor="var(--blue)" stopOpacity={0} />
            </linearGradient>
            {/* La lumière du tube : deux flous du même trait, un serré et un large. En pixels (`userSpaceOnUse`), sinon une
                courbe plate, sans hauteur, n'aurait pas de halo du tout. */}
            <filter id={`${id}-halo`} filterUnits="userSpaceOnUse" x={0} y={-30} width={width} height={height + 60}>
              <feGaussianBlur stdDeviation="3" result="near" />
              <feGaussianBlur in="SourceGraphic" stdDeviation="11" result="far" />
              <feMerge>
                <feMergeNode in="far" />
                <feMergeNode in="far" />
                <feMergeNode in="near" />
              </feMerge>
            </filter>
          </defs>
          {axisTicks(max, !config.money).map((tick) => (
            <g key={tick}>
              <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} stroke="var(--admin-line)" strokeWidth={1} />
              <text x={MARGIN.left - 10} y={y(tick) + 4} textAnchor="end" fontSize={12} fill="var(--ink-muted)">
                {config.money ? shortAmount(tick) : tick}
              </text>
            </g>
          ))}
          {all.map((point, index) =>
            labelled(point, index) ? (
              <text key={index} x={x(index)} y={height - 6} textAnchor="middle" fontSize={12} fill={active === index ? "var(--ink)" : "var(--ink-muted)"}>
                {dayText(point)}
              </text>
            ) : null,
          )}
          {/* `key` : changer de mesure ou de période redessine la courbe ; une vente qui arrive la met à jour sans rejouer. */}
          {last ? (
            <g key={`${metric}-${days}`} fill="none" strokeLinecap="round" strokeLinejoin="round">
              <path className="day-area" d={`${line}L${last.x} ${floor}L${spots[0].x} ${floor}Z`} fill={`url(#${id}-aire)`} />
              <path className="day-halo" d={line} stroke="var(--blue)" strokeWidth={5} filter={`url(#${id}-halo)`} />
              <path className="day-line" d={line} strokeWidth={3} pathLength={1} />
              <circle className="day-dot" cx={last.x} cy={last.y} r={5.5} />
            </g>
          ) : null}
          {active !== null && spots[active] ? (
            <g pointerEvents="none">
              <line x1={spots[active].x} x2={spots[active].x} y1={MARGIN.top} y2={floor} stroke="var(--blue-ink)" strokeWidth={1} strokeDasharray="3 4" />
              <circle className="day-dot" cx={spots[active].x} cy={spots[active].y} r={5.5} />
            </g>
          ) : null}
          {/* Les zones qui réagissent : toute la hauteur de la colonne, pour qu'un jour sans vente se touche aussi. */}
          {points.map((point, index) => (
            <rect
              key={index}
              x={x(index) - step / 2}
              y={MARGIN.top}
              width={step}
              height={floor - MARGIN.top}
              fill="transparent"
              tabIndex={0}
              role="img"
              aria-label={`${pointLabel(point)} : ${show(metricValue(point, metric))}`}
              onPointerEnter={() => setActive(index)}
              onClick={() => setActive(index)}
              onFocus={() => setActive(index)}
              onBlur={() => setActive(null)}
              style={{ outline: "none" }}
            />
          ))}
        </svg>

        {/* L'infobulle : jamais plus près du bord que 16 % (elle sortirait du bloc). */}
        {hovered && active !== null ? (
          <div
            role="status"
            className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 rounded-xl border border-[var(--admin-line)] bg-surface px-3 py-2 text-sm whitespace-nowrap shadow-lg"
            style={{ left: `${Math.min(84, Math.max(16, (spots[active].x / width) * 100))}%` }}
          >
            <p className="text-ink-muted">{pointLabel(hovered)}</p>
            <p className="font-display text-base font-bold tabular-nums">{show(metricValue(hovered, metric))}</p>
            {metric === "sales" ? (
              <p className="text-xs text-ink-muted">
                {hovered.orders} commande{hovered.orders > 1 ? "s" : ""}
              </p>
            ) : null}
          </div>
        ) : null}

        {locked ? (
          <div className="absolute inset-0 grid place-items-center">
            <button type="button" className="btn btn-secondary btn-small" onClick={() => reveal(PROFIT_KEY)}>
              Bénéfice masqué : saisir le code
            </button>
          </div>
        ) : !loading && total === 0 ? (
          <p className="pointer-events-none absolute inset-0 grid place-items-center text-sm text-ink-muted">Rien sur cette période.</p>
        ) : null}
      </div>

      {metric === "profit" && !locked && profitUnknown > 0 ? (
        <p className="text-xs text-ink-muted">
          {profitUnknown} vente{profitUnknown > 1 ? "s" : ""} sans prix d&apos;achat connu n&apos;{profitUnknown > 1 ? "entrent" : "entre"} pas dans le bénéfice.
        </p>
      ) : null}

      <table className="sr-only">
        <caption>{days === 1 ? `${config.label} par heure aujourd'hui` : `${config.label} par jour ${periodLabel(days)}`}</caption>
        <thead>
          <tr>
            <th scope="col">{days === 1 ? "Heure" : "Jour"}</th>
            <th scope="col">{config.label}</th>
          </tr>
        </thead>
        <tbody>
          {points.map((point, index) => (
            <tr key={index}>
              <th scope="row">{pointLabel(point)}</th>
              <td>{show(metricValue(point, metric))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
