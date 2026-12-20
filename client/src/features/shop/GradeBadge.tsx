"use client";

import type { CSSProperties } from "react";
import { useCountUp } from "@/lib/useCountUp";

// La note d'état d'une occasion (18/12, « un truc stylé genre une roue ») : un anneau qui se remplit à hauteur de la note,
// le chiffre au centre. La couleur suit la valeur affichée : rouge en dessous de 6, ambre de 6 à 7, verte dès 8, vert foncé à 10, comme la batterie. Comme le
// chiffre monte de 0 à la note (20/12), l'anneau passe par le rouge et l'ambre avant d'arriver à sa couleur.
// L'animation part quand la roue est à l'écran, pas au chargement de la page : sinon elle se jouait sans être vue.
// `pathLength={100}` : le cercle mesure 100 quelle que soit sa taille, donc la partie remplie est la note × 10.
export default function GradeBadge({ grade }: { grade: number }) {
  const [ref, value] = useCountUp<HTMLParagraphElement>(grade);

  const tone = value >= 10 ? "top" : value >= 8 ? "good" : value >= 6 ? "fair" : "low";
  return (
    <p ref={ref} className="grade-wheel ml-auto shrink-0" data-tone={tone} aria-label={`État ${grade} sur 10`}>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle className="grade-track" cx="32" cy="32" r="28" />
        <circle
          className="grade-ring"
          cx="32"
          cy="32"
          r="28"
          pathLength={100}
          style={{ "--filled": Math.min(Math.max(value, 0), 10) * 10 } as CSSProperties}
        />
      </svg>
      {/* Pendant la montée, le chiffre entier atteint ; à la fin, la note exacte. */}
      <span className="grade-value">
        {value >= grade ? grade : Math.floor(value)}
        <small>/10</small>
      </span>
      <span className="grade-label">État</span>
    </p>
  );
}
