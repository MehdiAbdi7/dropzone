// Passer d'un appareil à l'autre (06/12, « au bon endroit » : au-dessus de la fiche qu'il change) : des flèches de part et
// d'autre de « Variante 2 sur 3 », dans un cadre à décor comme les autres cartes. PC et tablettes, et depuis le 10/12 les
// occasions des smartphones, qui avaient une liste déroulante.
export default function VariantSwitcher({
  name,
  index,
  count,
  onStep,
}: {
  // « Variante » ou « Occasion ».
  name: string;
  index: number;
  count: number;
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
    </div>
  );
}
