// Le manège du socle (25/12, idée de Mehdi) : on attrape l'appareil, il suit le pouce le long du cercle, et la couleur d'à côté arrive
// par l'autre bord. Sans React : où se trouve un appareil selon ce que le manège a tourné.

// Le dessus du socle, en pixels : sa demi-largeur et sa demi-hauteur.
export type Circle = { radius: number; depth: number };
// La couleur d'à côté : le manège tourne à droite pour la suivante (1), qui arrive donc par la gauche ; à gauche pour la précédente (-1).
export type Delta = 1 | -1;

// Un pas de couleur : un peu plus d'un quart de tour, l'appareil est alors passé derrière.
const STEP = (100 * Math.PI) / 180;
// Il ne va pas jusqu'au bord : son ombre y dépasserait du socle.
const TRACK = 0.8;

const round = (value: number) => Math.round(value * 1000) / 1000 + 0;

// `turn` : 0, devant ; 1, parti par la droite ; -1, par la gauche. Au fond du cercle, il est plus haut, plus petit, et s'efface.
export function pose(turn: number, { radius, depth }: Circle): { transform: string; opacity: number } {
  const angle = turn * STEP;
  const away = 1 - Math.cos(angle);
  return {
    transform: `translate(${round(Math.sin(angle) * radius * TRACK)}px, ${round(-away * depth)}px) scale(${round(1 - away * 0.3)})`,
    opacity: round(Math.min(1, Math.max(0, (1 - Math.abs(turn)) / 0.45))),
  };
}

// Le chemin du pouce pour un pas entier : au départ, l'appareil avance exactement avec lui.
export const reachOf = ({ radius }: Circle) => radius * TRACK * STEP;

export const sideOfDrag = (across: number): Delta => (across > 0 ? 1 : -1);

// Les images d'un trajet, d'arrêt en arrêt, calculées d'avance : la carte graphique les joue seule, même quand un petit téléphone est
// occupé.
const FRAMES = 12;
export const glide = ([start, ...stops]: number[], circle: Circle) => [
  pose(start, circle),
  ...stops.flatMap((to, at) => {
    const from = at === 0 ? start : stops[at - 1];
    return Array.from({ length: FRAMES }, (_, step) => pose(from + ((to - from) * (step + 1)) / FRAMES, circle));
  }),
];
