// Les règles des carrousels en boucle, sans React ni navigateur.
//
// Depuis le 02/12, la dérive est une animation de déplacement (`transform`) que le navigateur joue seul. Avant, le
// carrousel écrivait `scrollLeft` à chaque image : à 38 px/s et 60 images par seconde, cela fait 0,6 px par image, or le
// défilement se fait en pixels entiers. La piste restait donc immobile sur plus d'une image sur trois, sans régularité :
// c'est la saccade qu'on voyait. Un déplacement, lui, se dessine au sous-pixel.

// Sur téléphone et écran tactile (22/12), les catégories ne défilent pas : une grille, avec une seule copie de la liste.
// La même condition est dans carousel.css, qui cache les deux autres copies.
export const STILL_QUERY = "(hover: none), (max-width: 639px), (orientation: portrait)";

// Combien de temps la page doit être immobile avant qu'on écrive `scrollLeft`. Le défilement tactile de la page
// continue par élan après le lever du doigt : 250 ms de calme couvrent la fin de cet élan.
export const PAGE_SCROLL_QUIET_MS = 250;

// Même chose pour le carrousel lui-même : après un grand coup de doigt, l'élan peut durer plus de 2 s sur iPhone, bien
// au-delà de la pause de 2,5 s qui part du lever du doigt. Tant que le carrousel bouge sous l'effet du geste, la
// dérive attend ; elle repart 1,2 s après le dernier mouvement.
export const CAROUSEL_SCROLL_QUIET_MS = 1200;

// Dans combien de millisecondes le carrousel peut-il avancer ? 0 : tout de suite. null : pas avant qu'un événement
// change la situation (la souris s'en va, il revient à l'écran).
export function driftDelay({
  paused,
  visible,
  reducedMotion,
  now,
  holdUntil,
}: {
  // La souris est dessus, ou le clavier.
  paused: boolean;
  // Le carrousel est à l'écran.
  visible: boolean;
  // La personne a demandé moins d'animations.
  reducedMotion: boolean;
  now: number;
  // Jusqu'à quand un geste (doigt, molette, élan, flèche) le retient.
  holdUntil: number;
}): number | null {
  if (paused || !visible || reducedMotion) {
    return null;
  }
  return Math.max(0, holdUntil - now);
}

// Après un geste, le carrousel est replacé au milieu de sa boucle, ce qui écrit `scrollLeft`. Sur iPhone (25/11, vidéo
// de Mehdi), une telle écriture sous un doigt ou pendant le défilement de la page gênait le geste : on attend le calme.
export function recenterDelay({ touching, msSincePageScroll }: { touching: boolean; msSincePageScroll: number }): number {
  if (touching) {
    return PAGE_SCROLL_QUIET_MS;
  }
  return Math.max(0, PAGE_SCROLL_QUIET_MS - msSincePageScroll);
}

// La même vue, replacée : `left`, le défilement à écrire (toujours le même, aux trois quarts de la première copie, avec
// de quoi glisser des deux côtés), et `offset`, le déplacement à donner à la piste, moins d'une copie. Les trois copies
// étant identiques, `left + offset` montre la même image que `position`.
export function loopStart(position: number, period: number): { left: number; offset: number } {
  const left = Math.round(period * 0.75);
  const offset = (((position - left) % period) + period) % period;
  return { left, offset };
}

// Un événement de défilement du carrousel vient-il d'un geste, et non d'une écriture du carrousel ? Chaque écriture de
// `scrollLeft` déclenche elle-même un événement de défilement ; on compare la position lue à la dernière position
// écrite : égales (à un pixel près, les navigateurs arrondissent), c'est nous ; sinon, c'est un doigt, la molette,
// l'élan ou une flèche.
export function isUserScroll(currentLeft: number, lastWrittenLeft: number): boolean {
  return Math.abs(currentLeft - lastWrittenLeft) > 1;
}
