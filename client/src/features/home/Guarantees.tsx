import type { ReactNode } from "react";

export type Guarantee = { icon: ReactNode; title: string; text: string };

// Une rangée de garanties : une icône, un titre, une ligne. Deux colonnes sur mobile, quatre sur grand écran.
// En rangée (en bas de l'accueil) : l'icône dans une pastille. `compact` (la capsule sous le hero) : tout est
// centré, l'icône bleue sans pastille, pour une barre basse.
export default function Guarantees({ items, compact = false }: { items: Guarantee[]; compact?: boolean }) {
  return (
    <ul className={`grid grid-cols-2 gap-x-4 lg:grid-cols-4 lg:gap-0 ${compact ? "gap-y-4" : "gap-y-6"}`}>
      {items.map((item) => (
        <li
          key={item.title}
          className={`flex flex-col lg:px-5 lg:not-first:border-l lg:not-first:border-line ${
            compact ? "items-center gap-1 text-center" : "gap-3 sm:flex-row sm:items-center lg:first:pl-0"
          }`}
        >
          <span
            className={
              compact ? "text-blue-ink" : "grid size-11 shrink-0 place-items-center rounded-full bg-blue-soft text-blue-ink"
            }
          >
            {item.icon}
          </span>
          <div>
            <p className="font-display text-sm font-bold">{item.title}</p>
            <p className="mt-0.5 text-sm text-ink-muted">{item.text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
