import { Fragment, type CSSProperties } from "react";

// Un texte dont les mots montent l'un après l'autre de derrière une ligne invisible, à l'ouverture de la page (22/12,
// hero-intro.css). Chaque mot est dans une boîte qui le coupe (`rise`), et c'est lui qui glisse dedans (`rise-word`) : on
// n'anime que `transform`, sur quelques mots, donc rien n'est recalculé. Sans JavaScript.
// `from` : le rang du premier mot, pour enchaîner plusieurs textes. `className` va sur le mot lui-même et non autour : un
// dégradé découpé dans le texte ne suit pas un enfant qui bouge (Safari).
// L'élément qui l'utilise porte le texte entier en `aria-label`.
export default function RisingWords({ text, from = 0, className = "" }: { text: string; from?: number; className?: string }) {
  return text.split(" ").map((word, index) => (
    <Fragment key={index}>
      {index > 0 ? " " : null}
      <span aria-hidden="true" className="rise">
        <span className={`rise-word ${className}`} style={{ "--rise-order": from + index } as CSSProperties}>
          {word}
        </span>
      </span>
    </Fragment>
  ));
}
