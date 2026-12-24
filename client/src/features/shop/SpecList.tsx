import type { ReactNode } from "react";
import { besideCard, groupRows } from "./specRows";

// Le tableau des caractéristiques : un libellé à gauche, sa valeur à droite. Le même dans la page (ProductFacts) et dans la
// carte fusionnée d'un appareil (RefurbishedCard, NewCard) : une valeur peut être un morceau d'interface (la pastille de couleur).
// `wide` : sur ordinateur, le tableau passe sur deux colonnes (29/11, remarque de Mehdi : un tableau d'une colonne, dans la
// colonne étroite de droite, faisait une page beaucoup trop longue).
// `compact` : le tableau des cartes d'appareil, en blocs qui ont un point commun (groupRows) : l'appareil, son état, sa fiche
// technique (18/12). Les styles sont dans components.css (`spec-groups`).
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
  if (compact) {
    return (
      <div className="spec-groups">
        {groupRows(rows).map((group) => (
          <section key={group.title} className="spec-group">
            <h4 className="spec-group-title">{group.title}</h4>
            <dl className="spec-group-list" data-roomy={roomy ? "" : undefined}>
              {group.rows.map(([label, value]) => (
                <div key={label} className="spec-cell">
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    );
  }
  const listClass = wide ? "grid md:grid-cols-2 md:gap-x-10" : "divide-y divide-line";
  return (
    <dl className={listClass}>
      {besideCard(rows).map(([label, value]) => (
        <div key={label} className={`grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 py-2.5 text-sm ${wide ? "border-b border-line" : ""}`}>
          <dt className="text-ink-muted">{label}</dt>
          <dd className="font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
