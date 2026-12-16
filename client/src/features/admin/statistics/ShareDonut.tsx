"use client";

import { useState } from "react";
import { donutSegments, percentages, shortAmount } from "@/features/admin/dashboard/chartMath";
import { formatPrice } from "@/lib/format";

export type Slice = { label: string; value: number; color: string };

const RADIUS = 46;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

// D'où vient le chiffre d'affaires : l'anneau et sa légende, qui écrit chaque nom, part et montant (la couleur n'est
// jamais seule). Survoler une part ou sa ligne la met en avant.
export default function ShareDonut({ title, slices }: { title: string; slices: Slice[] }) {
  const [active, setActive] = useState<number | null>(null);
  const values = slices.map((slice) => Math.max(slice.value, 0));
  const total = values.reduce((sum, value) => sum + value, 0);
  const segments = donutSegments(values, CIRCUMFERENCE);
  const shares = percentages(values);
  const hovered = active === null ? null : slices[active];

  return (
    <section aria-label={title} className="card flex h-full flex-col gap-4 p-4 sm:p-5">
      <h2 className="text-lg">{title}</h2>
      <div className="relative mx-auto size-44">
        <svg viewBox="0 0 120 120" aria-hidden="true" className="size-full -rotate-90">
          <circle cx={60} cy={60} r={RADIUS} fill="none" stroke="var(--surface-2)" strokeWidth={15} />
          {segments.map((segment, index) =>
            segment.length > 0 ? (
              <circle
                key={slices[index].label}
                cx={60}
                cy={60}
                r={RADIUS}
                fill="none"
                stroke={slices[index].color}
                strokeWidth={active === index ? 19 : 15}
                // 2 unités de vide entre deux parts.
                strokeDasharray={`${Math.max(segment.length - 2, 1)} ${CIRCUMFERENCE}`}
                strokeDashoffset={-segment.offset}
                opacity={active === null || active === index ? 1 : 0.35}
                onPointerEnter={() => setActive(index)}
                onPointerLeave={() => setActive(null)}
              />
            ) : null,
          )}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-content-center justify-items-center text-center">
          <p className="font-display text-2xl font-extrabold">{active === null ? shortAmount(total) : `${shares[active]} %`}</p>
          <p className="max-w-24 text-xs text-ink-muted">{hovered ? hovered.label : total === 0 ? "aucune vente" : "DA"}</p>
        </div>
      </div>
      <ul className="space-y-2 text-sm">
        {slices.map((slice, index) => (
          <li key={slice.label} className="flex items-center gap-2.5" onPointerEnter={() => setActive(index)} onPointerLeave={() => setActive(null)}>
            <span aria-hidden="true" className="size-3 shrink-0 rounded-full" style={{ background: slice.color }} />
            <span className="min-w-0 flex-1 truncate font-semibold">{slice.label}</span>
            <span className="tabular-nums text-ink-muted">{shares[index]} %</span>
            <span className="min-w-24 shrink-0 text-right font-bold whitespace-nowrap tabular-nums">{formatPrice(slice.value)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
