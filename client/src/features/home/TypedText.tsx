import type { CSSProperties } from "react";

// Un texte qui s'écrit lettre par lettre à l'ouverture de la page (hero-intro.css). Chaque lettre est déjà à sa
// place, seulement cachée : rien ne bouge pendant l'écriture. Sans JavaScript. `from` : le rang de la première
// lettre, pour qu'un second texte commence après le premier. Le titre qui l'utilise porte le texte entier en
// `aria-label` : un lecteur d'écran ne l'épelle pas.
export default function TypedText({ text, from = 0 }: { text: string; from?: number }) {
  return [...text].map((letter, index) => (
    <span key={index} aria-hidden="true" className="typed" style={{ "--typed-order": from + index } as CSSProperties}>
      {letter}
    </span>
  ));
}
