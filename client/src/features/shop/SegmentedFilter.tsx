"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import BrandName from "@/components/ui/BrandName";
import { ChevronDownIcon } from "@/components/ui/icons";
import RemoveFilter from "./RemoveFilter";
import { centeredAt, hiddenSides } from "./scrollRow";

const slide = (): ScrollBehavior => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth");

// Un filtre à quelques valeurs, toutes visibles : le sélecteur en pilule. Son nom ne s'écrit que dans le bloc et la fenêtre
// (shop-filters.css). Trop de valeurs pour la place : la rangée défile, un fondu montre qu'il en reste, la valeur choisie vient au
// milieu, et une souris a ses flèches (25/12, demande de Mehdi pour les types d'accessoires, qui vont augmenter).
export default function SegmentedFilter<T extends string>({
  label,
  name,
  options,
  value,
  roomy = false,
  onChange,
  onRemove,
}: {
  label: string;
  name: string;
  // `short` : le nom quand la place est comptée. `count` : combien de résultats, écrit seulement où il y a la place.
  options: readonly { value: T; label: string; short?: string; count?: number; disabled?: boolean; icon?: ReactNode }[];
  value: T;
  // Des noms longs : ils gardent leur air sur téléphone, et la rangée défile.
  roomy?: boolean;
  onChange: (value: T) => void;
  onRemove?: () => void;
}) {
  const row = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState("");
  const look = () => row.current && setHidden(hiddenSides(row.current));
  useEffect(() => {
    const zone = row.current;
    if (!zone) return;
    // Dès qu'elle se voit, et chaque fois que sa place change.
    const sizes = new ResizeObserver(() => {
      const chosen = zone.querySelector('[aria-pressed="true"]');
      if (chosen && hiddenSides(zone)) zone.scrollBy({ left: centeredAt(chosen.getBoundingClientRect(), zone.getBoundingClientRect()), behavior: slide() });
      setHidden(hiddenSides(zone));
    });
    sizes.observe(zone);
    return () => sizes.disconnect();
  }, [value, options.length]);
  const arrow = (side: "start" | "end") =>
    hidden.includes(side) ? (
      <button type="button" className="row-arrow" data-side={side} aria-hidden="true" tabIndex={-1} onClick={() => row.current?.scrollBy({ left: (side === "end" ? 0.8 : -0.8) * row.current.clientWidth, behavior: slide() })}>
        <ChevronDownIcon size={18} />
      </button>
    ) : null;
  return (
    <div className="filter-group">
      <div className="filter-group-head">
        <span className="filter-label">{label}</span>
        {onRemove ? <RemoveFilter label={label} onRemove={onRemove} /> : null}
      </div>
      <div ref={row} role="group" aria-label={name} className="segmented" data-roomy={roomy || undefined} data-hidden={hidden || undefined} onScroll={look}>
        {options.map((option) => (
          <button key={option.value} type="button" data-value={option.value} aria-pressed={value === option.value} disabled={option.disabled} onClick={() => value !== option.value && onChange(option.value)}>
            {option.icon}
            {option.short ? (
              <>
                <span className="filter-long">{option.label}</span>
                <span className="filter-short">{option.short}</span>
              </>
            ) : (
              // Une marque d'accessoire s'écrit avec son logo ; les autres choix, comme avant.
              <BrandName name={option.label} />
            )}
            {option.count === undefined ? null : <span className="segmented-count">{option.count}</span>}
          </button>
        ))}
      </div>
      {arrow("start")}
      {arrow("end")}
    </div>
  );
}
