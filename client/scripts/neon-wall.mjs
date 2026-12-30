// Fabrique la lumière des néons derrière le socle du hero : public/neon-wall.webp (sombre) et public/neon-wall-light.webp (clair).
// À relancer seulement si les traits changent (src/features/home/neonPaths.ts) : `node scripts/neon-wall.mjs`, dans client/.
//
// L'image est un mur et un sol laqués. Chaque point du mur additionne la lumière de tous les points des tubes, plus faible avec la
// distance : la lumière suit donc le dessin des néons, au lieu d'un halo rond. Sous la ligne du sol, on voit le mur retourné, comme dans
// un miroir, de plus en plus flou et faible.
import { writeFileSync } from "node:fs";
import sharp from "sharp";
import { LEFT_PATHS, RIGHT_PATHS } from "../src/features/home/neonPaths.ts";

// La partie dessinée, dans le repère 600 × 480 du socle (les mêmes nombres que `.hero-stage::before`, utilities.css).
const FRAME = { left: -420, top: -260, right: 1020, bottom: 640 };
const PIXELS_PER_UNIT = 0.5;
const FLOOR = 372;
// Le bord avant du socle dans le sol : un arc sous le socle, bleu à gauche et rouge à droite.
const RIM = { center: 300, width: 246, height: 46, top: 502 };

const smooth = (from, to, value) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

// Un trait SVG (M, h, H, v, V et un arc de cercle) en points régulièrement espacés.
function pointsOf(path) {
  const words = path.match(/[a-z]|-?\d+(?:\.\d+)?/gi);
  const corners = [];
  let command = "M";
  let [x, y] = [0, 0];
  const next = () => Number(words.shift());
  while (words.length > 0) {
    if (/[a-z]/i.test(words[0])) command = words.shift();
    if (command === "M") [x, y] = [next(), next()];
    else if (command === "h") x += next();
    else if (command === "H") x = next();
    else if (command === "v") y += next();
    else if (command === "V") y = next();
    else if (command === "a") {
      const [radius, , , large, sweep, dx, dy] = Array.from({ length: 7 }, next);
      const side = Math.sqrt(Math.max(0, (4 * radius ** 2) / (dx ** 2 + dy ** 2) - 1)) * (large === sweep ? -1 : 1);
      const center = [x + dx / 2 - (side * dy) / 2, y + dy / 2 + (side * dx) / 2];
      const from = Math.atan2(y - center[1], x - center[0]);
      let to = Math.atan2(y + dy - center[1], x + dx - center[0]);
      if (sweep && to < from) to += 2 * Math.PI;
      if (!sweep && to > from) to -= 2 * Math.PI;
      for (let i = 1; i < 12; i++) {
        const angle = from + ((to - from) * i) / 12;
        corners.push([center[0] + radius * Math.cos(angle), center[1] + radius * Math.sin(angle)]);
      }
      [x, y] = [x + dx, y + dy];
    } else throw new Error(`Commande SVG inconnue : ${command}`);
    corners.push([x, y]);
  }
  return corners.slice(1).flatMap(([x2, y2], i) => {
    const [x1, y1] = corners[i];
    const count = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / 12));
    return Array.from({ length: count }, (_, k) => [x1 + ((x2 - x1) * (k + 0.5)) / count, y1 + ((y2 - y1) * (k + 0.5)) / count]);
  });
}

// La lumière reçue en un point du mur par des tubes posés à `gap` devant lui : près des tubes si `gap` est petit, large sinon.
const received = (tubes, x, y, gap, falloff) =>
  tubes.reduce((sum, [tx, ty]) => sum + (((x - tx) ** 2 + (y - ty) ** 2) / gap ** 2 + 1) ** -falloff, 0) / tubes.length;

const TUBES = { blue: LEFT_PATHS.flatMap(pointsOf), red: RIGHT_PATHS.flatMap(pointsOf) };

function lightAt(x, y) {
  const under = Math.max(0, y - FLOOR);
  const wallY = under > 0 ? FLOOR - under : y;
  const blur = 1 + under / 210;
  const mirror = under > 0 ? 1 + (0.8 * Math.exp(-under / 170) - 1) * smooth(0, 46, under) : 1;
  const wall = (tubes) => ((received(tubes, x, wallY, 30 * blur, 1.6) * 7) / blur + received(tubes, x, wallY, 150, 1.7) * 1.15) * mirror;

  const across = (x - RIM.center) / RIM.width;
  let rim = 0;
  if (Math.abs(across) < 1) {
    const line = RIM.top + RIM.height * Math.sqrt(1 - across ** 2);
    rim = Math.exp(-(((y - line) / 9) ** 2)) * (1 - across ** 6);
  }
  // Tout s'éteint avant le bord de l'image : aucune coupure. En bas, avant la fin du hero d'un petit PC (637).
  const inside =
    smooth(0, 300, x - FRAME.left) * smooth(0, 300, FRAME.right - x) * smooth(0, 240, y - FRAME.top) * smooth(12, 130, FRAME.bottom - y);
  // Le milieu reste neutre : le bleu et le rouge ne se mélangent pas en violet.
  return {
    blue: (wall(TUBES.blue) * (1 - smooth(190, 344, x)) + 0.5 * rim * (1 - smooth(-0.5, 0.35, across))) * inside,
    red: (wall(TUBES.red) * smooth(256, 410, x) + 0.5 * rim * smooth(-0.35, 0.5, across)) * inside,
  };
}

// Sur du noir, la lumière s'ajoute.
function onBlack({ blue, red }) {
  const color = [0.06 * blue + red, 0.19 * blue + 0.03 * red, blue + 0.12 * red].map((value) => 1 - Math.exp(-1.1 * value));
  const alpha = Math.max(...color, 0.0001);
  return [...color.map((value) => (value / alpha) * 255), alpha * 255];
}

// Sur du blanc, une lumière colorée retire les autres couleurs. Un bleu franc, jamais lavande.
function onWhite({ blue, red }) {
  const share = red / (blue + red + 0.000001);
  return [245 * share, 96 - 66 * share, 255 - 188 * share, (1 - Math.exp(-0.9 * (blue + red))) * 255 * 0.34];
}

const width = (FRAME.right - FRAME.left) * PIXELS_PER_UNIT;
const height = (FRAME.bottom - FRAME.top) * PIXELS_PER_UNIT;
const lights = Array.from({ length: width * height }, (_, i) =>
  lightAt(FRAME.left + ((i % width) + 0.5) / PIXELS_PER_UNIT, FRAME.top + (Math.floor(i / width) + 0.5) / PIXELS_PER_UNIT),
);
for (const [file, colorOf] of [["neon-wall.webp", onBlack], ["neon-wall-light.webp", onWhite]]) {
  const pixels = Buffer.from(lights.flatMap((light) => colorOf(light).map(Math.round)));
  const image = await sharp(pixels, { raw: { width, height, channels: 4 } }).webp({ quality: 92, effort: 6 }).toBuffer();
  writeFileSync(new URL(`../public/${file}`, import.meta.url), image);
  console.log(`${file} : ${width} × ${height}, ${Math.round(image.length / 1024)} Ko`);
}
