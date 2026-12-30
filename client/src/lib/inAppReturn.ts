// Retour dans l'appli Instagram ou Facebook (31/12, vidéo de Mehdi) : leur navigateur garde parfois une marge du haut fausse, de la
// hauteur de l'encoche, et le haut de chaque page devient inaccessible. `viewport-fit=cover` dit à l'iPhone de ne plus ajouter cette
// marge ; l'enlever juste après la fait recalculer. La page finit avec le même réglage qu'avant.
const COVER = ", viewport-fit=cover";
// Le temps que l'iPhone applique le premier réglage avant de le reprendre.
const HOLD_MS = 400;

export function isMetaInApp(userAgent: string): boolean {
  return /iPhone|iPad/.test(userAgent) && /Instagram|FBAN|FBAV/.test(userAgent);
}

export function refreshTopInset(meta: { content: string }) {
  // Déjà en cours (deux retours rapprochés) : le premier remettra le réglage.
  if (meta.content.endsWith(COVER)) return;
  meta.content += COVER;
  setTimeout(() => {
    meta.content = meta.content.replace(COVER, "");
  }, HOLD_MS);
}
