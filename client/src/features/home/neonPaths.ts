// Les traits de néon du socle, dans son repère 600 × 480. Les bleus débordent à gauche (x négatifs), les rouges à droite (au-delà de
// 600) : posés derrière le socle, ils sortent du cadre comme sur les bannières. Lus par le dessin (NeonLines) et par le calcul de leur
// lumière sur le mur (scripts/neon-wall.mjs, à relancer si un trait change).
export const LEFT_PATHS = [
  "M-40 70 100 210v110",
  "M-60 190 50 300h110",
  "M40 -20 230 170",
  "M-30 390 90 270",
  "M10 500 150 360h70",
];
export const RIGHT_PATHS = [
  "M640 70 500 210v110",
  "M660 190 550 300H440",
  "M560 -20 370 170",
  "M650 330a150 150 0 0 0-150 150",
  "M590 500 450 360h-70",
];
