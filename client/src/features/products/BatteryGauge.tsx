"use client";

import { useCountUp } from "@/lib/useCountUp";
import { BATTERY_FILL, batteryTone } from "./batteryTone";

// La santé de la batterie en jauge. La couleur aide, mais le chiffre est toujours
// écrit : l'information ne passe jamais par la couleur seule. La règle des couleurs est dans batteryTone.ts
// (30/11) ; cette jauge est la seule du site : la fiche d'occasion, la boutique et l'accueil l'utilisent.
// `bare` : sans le mot « Batterie », quand la case qui la contient le dit déjà.
export default function BatteryGauge({ value, bare = false }: { value: number; bare?: boolean }) {
  // La barre et le chiffre montent depuis 0 (20/12) : la couleur suit la valeur affichée, comme la roue de la note.
  const [ref, shown] = useCountUp<HTMLDivElement>(value);
  const color = BATTERY_FILL[batteryTone(shown)];
  return (
    <div ref={ref} className={bare ? undefined : "min-w-32"}>
      <p className={bare ? undefined : "text-sm"}>
        {bare ? null : <span className="text-ink-muted">Batterie </span>}
        <span className={bare ? "tabular-nums" : "font-display font-bold tabular-nums"}>{Math.round(shown)} %</span>
      </p>
      <div
        className="mt-1 h-2 overflow-hidden rounded-full bg-surface-2"
        role="meter"
        aria-label="Santé de la batterie"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
      >
        <div className={`h-full rounded-full transition-colors duration-300 ${color}`} style={{ width: `${shown}%` }} />
      </div>
    </div>
  );
}
