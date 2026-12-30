// Le manège du socle (25/12, idée de Mehdi) : on attrape l'appareil, il suit le pouce le long du cercle, et la couleur d'à côté arrive
// par l'autre bord. Sans React : où se trouve un appareil selon ce que le manège a tourné.

// Le dessus du socle, en pixels : sa demi-largeur et sa demi-hauteur.
export type Circle = { radius: number; depth: number };
// La couleur d'à côté, dans l'ordre des puces et en boucle : 1, celle de droite ; -1, celle de gauche. Elle entre du côté où elle est
// (25/12, remarque de Mehdi : le manège tournait à l'envers des puces).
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

// Le pouce emmène l'appareil à gauche : c'est la couleur de droite qui arrive.
export const sideOfDrag = (across: number): Delta => (across > 0 ? -1 : 1);

// En dessous, ce n'est pas encore un geste.
const SLOP = 6;
// Le pouce part en arrondi : jusqu'à 60° de travers, il tourne encore l'appareil (31/12, Galaxy S22 Ultra).
const SLANT = 1.7;

// Ce que fait la main depuis qu'elle a pris l'appareil. Elle part souvent un peu de travers : tant qu'elle ne va pas sur le côté, on
// l'attend ; avant, le geste était perdu pour de bon (26/12, remarque de Mehdi : « des fois le grab marche pas »). Un doigt qui va
// surtout vers le haut ou le bas fait défiler la page ; une souris, jamais.
export function handMove(across: number, down: number, byMouse: boolean): "rest" | "moves" | "turns" {
  const [side, along] = [Math.abs(across), Math.abs(down)];
  if (side >= SLOP && (byMouse || side * SLANT >= along)) return "turns";
  return Math.max(side, along) < SLOP ? "rest" : "moves";
}

// Les deux appareils tournent ensemble, à un pas d'écart : celui qui part, puis celui qui arrive.
export const turnsOf = (part: number, side: Delta): [number, number] => [-part * side, (1 - part) * side];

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
