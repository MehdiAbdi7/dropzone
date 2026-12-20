import type { CSSProperties } from "react";

// Découpe en caractères tels qu'on les voit : un émoji composé (❤️, 🫶🏻) reste entier, sinon il se casse en morceaux.
const letters = (text: string) => Array.from(new Intl.Segmenter("fr").segment(text), (part) => part.segment);

// Un texte qui s'écrit lettre par lettre à l'ouverture de la page (hero-intro.css). Chaque lettre est déjà à sa
// place, seulement cachée : rien ne bouge pendant l'écriture. Sans JavaScript. `from` : le rang de la première
// lettre, pour qu'un second texte commence après le premier. `step` : la durée d'une lettre en millisecondes, plus
// courte pour un long texte (les avis, 20/12). L'élément qui l'utilise porte le texte entier en `aria-label` ou en
// texte réservé au lecteur d'écran : celui-ci ne l'épelle pas.
export default function TypedText({ text, from = 0, step }: { text: string; from?: number; step?: number }) {
  return letters(text).map((letter, index) => (
    <span
      key={index}
      aria-hidden="true"
      className="typed"
      style={{ "--typed-order": from + index, "--typed-step": step ? `${step}ms` : undefined } as CSSProperties}
    >
      {letter}
    </span>
  ));
}
