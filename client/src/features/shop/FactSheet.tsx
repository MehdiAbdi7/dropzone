import { type CSSProperties, isValidElement, type ReactNode } from "react";
import { SpecGlyph } from "@/components/ui/icons";
import type { FactRow, Sheet } from "./factSheets";
import { specIcon } from "./series";

// « 256 Go », « 6,9 pouces », « 12 mois » : le nombre en grand, son unité plus petite.
function KeyValue({ value }: { value: ReactNode }) {
  const parts = typeof value === "string" ? /^(\d[\d\s,]*)\s(\p{L}+)$/u.exec(value) : null;
  if (!parts) return value;
  return (
    <>
      {parts[1]} <small>{parts[2]}</small>
    </>
  );
}

// « 4,6 GHz », « 48 Mpx », « RJ-45 », « 150 × 72 », « HDMI 2.1 » : ce qui va ensemble ne se sépare pas en fin de ligne (\u2060 : une jointure invisible).
const withUnits = (value: ReactNode) =>
  typeof value === "string" ? value.replace(/(\d) (?=\p{L}{1,4}(?!\p{L}))/gu, "$1\u00a0").replaceAll(" × ", "\u00a0×\u00a0").replace(/ (?=:)|(?<=[A-Z]) (?=\d)/g, "\u00a0").replace(/([A-Z])-(?=[A-Z\d])/g, "$1-\u2060") : value;

// La place d'une valeur quand deux se partagent la largeur : `short` tient toujours sur une demi-largeur, `medium` pas sur un
// téléphone, `long` nulle part. Une liste (les pièces changées) est longue.
function sizeOf(value: ReactNode): "short" | "medium" | "long" {
  if (typeof value !== "string") return isValidElement(value) && value.type === "ul" ? "long" : "short";
  return value.length <= 16 ? "short" : value.length <= 40 ? "medium" : "long";
}

// Un onglet de la fiche (26/12) : l'essentiel en grand, dans la même rangée que sur la page du modèle (demande de Mehdi : l'icône,
// la valeur, son nom, un mur bleu entre deux), puis les familles, l'icône à côté du nom et jamais de case autour. Une seule
// famille : son titre ne dirait rien de plus. Le dessin est dans card-tabs.css.
export default function FactSheet({ keys = [], groups, plain = false }: Sheet & { plain?: boolean }) {
  // La fiche technique (27/12, demande de Mehdi : « des lignes de texte simples, une icône à gauche ») : ni cases ni familles.
  if (plain) {
    const rows = [...keys.map(({ label, value, detail }): FactRow => [label, !detail ? value : label === "Carte graphique" ? <>{value}<span className="block">{detail}</span></> : `${value}, ${detail}`]), ...groups.flatMap((group) => group.rows)];
    // Une fiche longue est sur deux colonnes sur ordinateur (card-tabs.css) : un nombre impair laisserait une ligne seule (01/01,
    // demande de Mehdi : « un rendu propre »). Le poids et les dimensions se lisent alors ensemble.
    const weight = rows.findIndex(([label]) => label === "Poids");
    const size = rows.findIndex(([label]) => label === "Dimensions");
    if (rows.length > 12 && rows.length % 2 === 1 && weight >= 0 && size >= 0) {
      rows[weight] = ["Poids et dimensions", `${rows[weight][1]}, ${rows[size][1]}`];
      rows.splice(size, 1);
    }
    return (
      <dl className="fact-lines">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>
              <SpecGlyph icon={specIcon(label)} size={16} />
              {label} :
            </dt>{" "}
            <dd>{withUnits(value)}</dd>
          </div>
        ))}
      </dl>
    );
  }
  return (
    <div className="fact-sheet">
      {keys.length > 0 ? (
        <dl className="fact-keys" style={{ "--keys": keys.length } as CSSProperties}>
          {keys.map(({ label, value, detail }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                <span className="fact-icon">
                  <SpecGlyph icon={specIcon(label)} />
                </span>
                <KeyValue value={value} />
              </dd>
              {detail ? <dd className="fact-detail">{withUnits(detail)}</dd> : null}
            </div>
          ))}
        </dl>
      ) : null}
      {groups.length > 0 ? (
        <div className="fact-groups" data-groups={groups.length}>
          {groups.map(({ title, rows }) => (
            <section key={title}>
              {groups.length > 1 ? <h4>{title}</h4> : null}
              <dl>
                {rows.map(([label, value]) => (
                  <div key={label} data-size={sizeOf(value)}>
                    <dt>
                      <SpecGlyph icon={specIcon(label)} size={15} />
                      {label}
                    </dt>
                    <dd>{withUnits(value)}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      ) : null}
    </div>
  );
}
