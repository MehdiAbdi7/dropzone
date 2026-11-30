import type { ReactNode } from "react";

// Le tableau des caractéristiques : un libellé à gauche, sa valeur à droite. Le même dans la page (ProductFacts) et dans la
// carte fusionnée d'un appareil (RefurbishedCard, NewCard) : une valeur peut être un morceau d'interface (la pastille de couleur).
export default function SpecList({ rows }: { rows: [string, ReactNode][] }) {
  if (rows.length === 0) {
    return null;
  }
  return (
    <dl className="divide-y divide-line">
      {rows.map(([label, value]) => (
        <div key={label} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 py-2.5 text-sm">
          <dt className="text-ink-muted">{label}</dt>
          <dd className="font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
