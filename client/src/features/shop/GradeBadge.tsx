// La note d'état d'une occasion (18/12, « pas propre ») : « ÉTAT 10/10 » en une seule pastille, le mot avant le chiffre.
// La couleur suit la note : verte dès 8, ambre de 6 à 7, rouge en dessous.
export default function GradeBadge({ grade }: { grade: number }) {
  const tone = grade >= 8 ? "good" : grade >= 6 ? "fair" : "low";
  return (
    <p className="grade-badge ml-auto shrink-0" data-tone={tone} aria-label={`État ${grade} sur 10`}>
      <span className="grade-label">État</span>
      <span className="grade-value">
        {grade}
        <small>/10</small>
      </span>
    </p>
  );
}
