// La flèche d'un bord, pour dire qu'on peut glisser de ce côté : un petit bouton rond au milieu de la hauteur (style
// .poster-hint, styles/series-posters.css). Utilisée par les affiches d'une série et par « Notre sélection » de l'accueil.
// Le parent doit être `relative` ; `className` dit à partir de quelle largeur la cacher.
export default function EdgeHint({
  side,
  onClick,
  label,
  className,
}: {
  side: "left" | "right";
  onClick: () => void;
  label: string;
  className: string;
}) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className={`poster-hint poster-hint-${side} ${className}`}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={side === "right" ? "m9 5 7 7-7 7" : "m15 5-7 7 7 7"} />
      </svg>
    </button>
  );
}
