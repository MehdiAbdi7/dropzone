import { Fragment } from "react";

// Passer d'un appareil à l'autre (06/12, « au bon endroit » : au-dessus de la fiche qu'il change) : des flèches de part et
// d'autre de « Variante 2 sur 3 », dans un cadre à décor comme les autres cartes. PC et tablettes, et depuis le 10/12 les
// occasions des smartphones, qui avaient une liste déroulante.
export default function VariantSwitcher({
  name,
  index,
  count,
  detail,
  onStep,
}: {
  // « Variante » ou « Occasion ».
  name: string;
  index: number;
  count: number;
  // Une ligne sous le titre : ce qui distingue l'appareil montré.
  detail?: string;
  onStep: (delta: 1 | -1) => void;
}) {
  if (count < 2) return null;
  const word = name.toLowerCase();
  return (
    <div className="viewer-switcher neon-deco" role="group" aria-label={`Changer d'${word === "occasion" ? "occasion" : "appareil"}`}>
      <button type="button" aria-label={`${name} précédente`} onClick={() => onStep(-1)}>
        ‹
      </button>
      {/* `key` : le texte repart d'une petite animation à chaque changement, pour qu'on voie que l'appareil a changé. */}
      <span key={index}>
        {name} {index + 1} sur {count}
      </span>
      <button type="button" aria-label={`${name} suivante`} onClick={() => onStep(1)}>
        ›
      </button>
      {/* Sur sa propre rangée, toute la largeur du cadre : entre les flèches, elle ne tenait pas sur téléphone. */}
      {detail ? (
        <small>
          {/* Une information ne se coupe jamais en deux (« 139 000 / DA ») : la ligne ne passe qu'entre deux. */}
          {detail.split(" · ").map((part, i) => (
            <Fragment key={i}>
              {i > 0 ? " · " : null}
              <b>{part}</b>
            </Fragment>
          ))}
        </small>
      ) : null}
    </div>
  );
}
