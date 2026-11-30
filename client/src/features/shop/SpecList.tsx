import type { ReactNode } from "react";

// Le tableau des caractéristiques : un libellé à gauche, sa valeur à droite. Le même dans la page (ProductFacts) et dans la
// carte fusionnée d'un appareil (RefurbishedCard, NewCard) : une valeur peut être un morceau d'interface (la pastille de couleur).
// `wide` : sur ordinateur, le tableau passe sur deux colonnes (29/11, remarque de Mehdi : un tableau d'une colonne, dans la
// colonne étroite de droite, faisait une page beaucoup trop longue).
export default function SpecList({ rows, wide = false }: { rows: [string, ReactNode][]; wide?: boolean }) {
  if (rows.length === 0) {
    return null;
  }
  return (
    <dl className={wide ? "grid md:grid-cols-2 md:gap-x-10" : "divide-y divide-line"}>
      {rows.map(([label, value]) => (
        <div
          key={label}
          className={`grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 py-2.5 text-sm ${wide ? "border-b border-line" : ""}`}
        >
          <dt className="text-ink-muted">{label}</dt>
          <dd className="font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
