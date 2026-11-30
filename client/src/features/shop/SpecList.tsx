import type { ReactNode } from "react";

// Le tableau des caractéristiques : un libellé à gauche, sa valeur à droite. Le même dans la page (ProductFacts) et dans la
// carte fusionnée d'un appareil (RefurbishedCard, NewCard) : une valeur peut être un morceau d'interface (la pastille de couleur).
// `wide` : sur ordinateur, le tableau passe sur deux colonnes (29/11, remarque de Mehdi : un tableau d'une colonne, dans la
// colonne étroite de droite, faisait une page beaucoup trop longue).
// `compact` (30/11, remarque de Mehdi : la carte de droite de la visionneuse dépassait la hauteur de l'écran) : le même tableau
// que `wide`, mais des lignes plus serrées et, dans les cartes, deux colonnes dès l'ordinateur. Moitié moins de lignes en hauteur.
export default function SpecList({
  rows,
  wide = false,
  compact = false,
}: {
  rows: [string, ReactNode][];
  wide?: boolean;
  compact?: boolean;
}) {
  if (rows.length === 0) {
    return null;
  }
  const listClass = compact ? "grid lg:grid-cols-2 lg:gap-x-6" : wide ? "grid md:grid-cols-2 md:gap-x-10" : "divide-y divide-line";
  const showLine = wide || compact;
  return (
    <dl className={listClass}>
      {rows.map(([label, value]) => (
        <div
          key={label}
          className={`grid text-sm ${compact ? "grid-cols-[7.5rem_minmax(0,1fr)] gap-3 py-1.5" : "grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 py-2.5"} ${showLine ? "border-b border-line" : ""}`}
        >
          <dt className={compact ? "text-ink-muted lg:whitespace-nowrap" : "text-ink-muted"}>{label}</dt>
          <dd className="font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
