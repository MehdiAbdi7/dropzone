// Où dessiner la barre de défilement d'une zone : sa largeur dit la part visible, sa place où l'on en est.
// `null` : tout tient dans la zone, pas de barre. `inset` : la marge laissée aux deux bouts (les zones arrondies).
export function scrollBar(scrollLeft: number, scrollWidth: number, clientWidth: number, inset = 18) {
  const hidden = scrollWidth - clientWidth;
  if (clientWidth === 0 || hidden <= 1) return null;
  const track = clientWidth - 2 * inset;
  const width = Math.max(24, (track * clientWidth) / scrollWidth);
  const progress = Math.min(1, Math.max(0, scrollLeft / hidden));
  return { x: Math.round(inset + (track - width) * progress), width: Math.round(width) };
}
