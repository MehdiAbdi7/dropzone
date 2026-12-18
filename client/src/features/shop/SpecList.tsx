import type { ReactNode } from "react";
import { isLongValue, longLast } from "./specRows";

// Le tableau des caractéristiques : un libellé à gauche, sa valeur à droite. Le même dans la page (ProductFacts) et dans la
// carte fusionnée d'un appareil (RefurbishedCard, NewCard) : une valeur peut être un morceau d'interface (la pastille de couleur).
// `wide` : sur ordinateur, le tableau passe sur deux colonnes (29/11, remarque de Mehdi : un tableau d'une colonne, dans la
// colonne étroite de droite, faisait une page beaucoup trop longue).
// `compact` : le tableau des cartes d'appareil. Deux colonnes dès la tablette, lignes serrées sur ordinateur pour que la
// carte tienne à l'écran (30/11) ; les valeurs longues vont à la fin, sur toute la largeur (05/12).
export default function SpecList({
  rows,
  wide = false,
  compact = false,
  roomy = false,
}: {
  rows: [string, ReactNode][];
  wide?: boolean;
  compact?: boolean;
  // Avec `compact`, des lignes plus hautes et du texte plus grand sur ordinateur (la carte de l'accueil, 18/12).
  roomy?: boolean;
}) {
  if (rows.length === 0) {
    return null;
  }
  const listClass = compact ? "grid md:grid-cols-2 md:gap-x-10 lg:gap-x-6" : wide ? "grid md:grid-cols-2 md:gap-x-10" : "divide-y divide-line";
  const compactRow = roomy
    ? "lg:grid-cols-[7rem_minmax(0,1fr)] lg:gap-3 lg:py-1"
    : "lg:grid-cols-[7rem_minmax(0,1fr)] lg:gap-3 lg:py-0.5";
  const showLine = wide || compact;
  return (
    <dl className={listClass}>
      {(compact ? longLast(rows) : rows).map(([label, value]) => (
        <div
          key={label}
          className={`grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 py-2.5 text-sm ${compact ? compactRow : ""} ${compact && isLongValue(value) ? "md:col-span-2" : ""} ${showLine ? "border-b border-line" : ""}`}
        >
          <dt className="text-ink-muted">{label}</dt>
          <dd className="font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
