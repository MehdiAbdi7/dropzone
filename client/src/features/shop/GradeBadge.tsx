import type { CSSProperties } from "react";

// La note d'état d'une occasion (18/12, « un truc stylé genre une roue ») : un anneau qui se remplit à hauteur de la note,
// le chiffre au centre. La couleur suit la note : verte dès 8, ambre de 6 à 7, rouge en dessous.
// `pathLength={100}` : le cercle mesure 100 quelle que soit sa taille, donc la partie remplie est la note × 10.
export default function GradeBadge({ grade }: { grade: number }) {
  const tone = grade >= 8 ? "good" : grade >= 6 ? "fair" : "low";
  return (
    <p className="grade-wheel ml-auto shrink-0" data-tone={tone} aria-label={`État ${grade} sur 10`}>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle className="grade-track" cx="32" cy="32" r="28" />
        <circle
          className="grade-ring"
          cx="32"
          cy="32"
          r="28"
          pathLength={100}
          style={{ "--filled": Math.min(Math.max(grade, 0), 10) * 10 } as CSSProperties}
        />
      </svg>
      <span className="grade-value">
        {grade}
        <small>/10</small>
      </span>
      <span className="grade-label">État</span>
    </p>
  );
}
