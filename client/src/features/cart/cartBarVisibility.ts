// Quand la barre du panier se montre ou se cache (02/12, demande de Mehdi) : fine, elle reste utile (nombre d'articles, total,
// un toucher pour le panier) sans recouvrir le contenu pendant la lecture. Sans React, pour être testée.
//
// - Elle se cache quand on fait défiler vers le bas, et revient dès qu'on remonte (ou près du haut de la page).
// - Elle se cache tout en bas de la page : le pied de page n'est jamais recouvert, donc plus de vide réservé sous lui.
// - Elle revient quelques secondes quand on ajoute un article, quoi qu'il en soit (le client voit l'ajout).

// Un défilement plus petit que cela (en pixels) ne compte pas : le doigt tremble, l'inertie rebondit.
export const SCROLL_STEP = 8;
// Sous cette distance du haut de la page, la barre est toujours montrée.
export const TOP_ZONE = 80;
// À cette distance (ou moins) de la fin de la page, elle est cachée.
export const END_ZONE = 24;
// Combien de temps l'ajout d'un article la force à se montrer.
export const FORCE_MS = 3000;

export type ScrollMemory = {
  // La dernière position à partir de laquelle on a compté un vrai mouvement.
  anchor: number;
  // Cachée parce qu'on descend.
  hiddenByScroll: boolean;
};

// L'état après un défilement jusqu'à la position `y`. Les petits mouvements s'accumulent depuis `anchor` : dix défilements de
// 1 px finissent par compter, un tremblement de 3 px va-et-vient ne compte jamais.
export function nextScroll(memory: ScrollMemory, y: number): ScrollMemory {
  if (y <= TOP_ZONE) {
    return { anchor: y, hiddenByScroll: false };
  }
  const moved = y - memory.anchor;
  if (Math.abs(moved) < SCROLL_STEP) {
    return memory;
  }
  return { anchor: y, hiddenByScroll: moved > 0 };
}

// Tout en bas de la page, ou la page ne défile même pas (elle tient dans l'écran, le pied de page est en bas).
export function atPageEnd(y: number, windowHeight: number, pageHeight: number): boolean {
  return pageHeight - (y + windowHeight) <= END_ZONE;
}

export function cartBarShown({
  hiddenByScroll,
  atEnd,
  forced,
}: {
  hiddenByScroll: boolean;
  atEnd: boolean;
  forced: boolean;
}): boolean {
  return forced || (!hiddenByScroll && !atEnd);
}
