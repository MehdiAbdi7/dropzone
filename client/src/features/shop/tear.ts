// La déchirure d'une affiche (SeriesTear), dessinée image par image. L'affiche crève au centre : des fentes courent vers les
// bords, puis le papier entre deux fentes (un lambeau) se replie vers l'extérieur en montrant son dos blanc. Le trou
// s'agrandit jusqu'à emporter toute l'affiche.
//
// Un pli, en géométrie : la ligne de pli est à la distance `fold` du centre, perpendiculaire à la direction du lambeau. Le
// papier entre le centre et cette ligne passe de l'autre côté, comme dans un miroir : ce qui était à `m` avant la ligne se
// retrouve `m` après.
type Point = [x: number, y: number];

export const TEAR_MS = 1150;
const FLAPS = 9;
const STEPS = 34;

// Un faux hasard, toujours le même pour un même nombre : les dents ne doivent pas bouger d'une image à l'autre.
function noise(seed: number) {
  const value = Math.sin(seed * 127.1 + 11.7) * 43758.5453;
  return value - Math.floor(value);
}

// De 0 à 1 quand `value` va de `from` à `to`, en douceur aux deux bouts.
function ramp(value: number, from: number, to: number) {
  const x = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return x * x * (3 - 2 * x);
}

// La direction de chaque fente : régulière, un peu bousculée.
const SLITS = Array.from({ length: FLAPS + 1 }, (_, k) => ((k + (noise((k % FLAPS) + 1) - 0.5) * 0.5) / FLAPS) * Math.PI * 2 - 1.9);

// Où en est le trou, de 0 (rien) à 1 (tout le papier est parti) : le papier résiste, puis cède d'un coup.
export function opening(progress: number, flap: number) {
  const own = Math.min(1, Math.max(0, (progress - 0.07 - noise(flap + 70) * 0.09) / 0.84));
  const resist = 1 - (1 - own) ** 4;
  return 0.16 * resist + 0.84 * own ** 1.9;
}

// Un point d'une fente, à la distance `far` du centre. Grandes ondulations, dents, puis fibres fines du papier.
function slitPoint(slit: number, far: number, size: number): Point {
  const angle = SLITS[slit];
  const id = slit % FLAPS;
  const at = (far / size) * STEPS * 1.6;
  const tooth = Math.floor(at);
  const mix = at - tooth;
  const jag = (noise(id * 91 + tooth) * (1 - mix) + noise(id * 91 + tooth + 1) * mix - 0.5) * 0.034;
  const wave = Math.sin((far / size) * 9 + id * 2.1) * 0.02;
  const aside = (jag + wave) * size * Math.min(1, far / (size * 0.06));
  return [Math.cos(angle) * far - Math.sin(angle) * aside, Math.sin(angle) * far + Math.cos(angle) * aside];
}

function trace(ctx: CanvasRenderingContext2D, points: Point[]) {
  ctx.beginPath();
  points.forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
}

// Dessine un instant de la déchirure sur un canevas `width` × `height`. Là où le papier est parti, le canevas est
// transparent : on voit la nouvelle affiche, qui est dessous.
export function drawTear(ctx: CanvasRenderingContext2D, image: HTMLImageElement, width: number, height: number, progress: number) {
  const size = Math.hypot(width, height) / 2;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  // Comme `object-fit: cover` : l'image remplit, le surplus est coupé.
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const [w, h] = [image.naturalWidth * scale, image.naturalHeight * scale];
  ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
  ctx.translate(width * 0.5, height * 0.51);

  const flaps = Array.from({ length: FLAPS }, (_, k) => {
    const middle = (SLITS[k] + SLITS[k + 1]) / 2;
    const half = (SLITS[k + 1] - SLITS[k]) / 2;
    const [ux, uy] = [Math.cos(middle), Math.sin(middle)];
    // La plus grande distance de l'affiche dans cette direction : au-delà, il n'y a plus de papier.
    const far = (Math.abs(ux) * width) / 2 + (Math.abs(uy) * height) / 2 + height * 0.02;
    const fold = far * opening(progress, k);
    const side = (slit: number): Point[] =>
      Array.from({ length: STEPS + 1 }, (_, step) => slitPoint(slit, ((fold / Math.cos(half)) * step) / STEPS, size));
    return { ux, uy, fold, left: side(k), right: side(k + 1) };
  });

  // Les fentes en avant du trou : une ligne sombre bordée du blanc du papier, de plus en plus fine vers la pointe. Elles
  // partent du bord du trou, jamais de l'intérieur : rien ne doit rester sur la nouvelle affiche.
  const crack = size * 0.42 * Math.min(1, progress / 0.12);
  // Elles se referment avant la fin : sinon, des zigzags clairs restent dans les coins, comme un éclair.
  const thin = 1 - ramp(progress, 0.3, 0.6);
  for (let slit = 0; slit < FLAPS; slit++) {
    const from = Math.min(flaps[slit].fold, flaps[(slit + FLAPS - 1) % FLAPS].fold);
    const points = Array.from({ length: STEPS + 1 }, (_, step) => slitPoint(slit, from + (crack * step) / STEPS, size));
    const normal: Point = [-Math.sin(SLITS[slit]), Math.cos(SLITS[slit])];
    for (const [color, wide] of [["#f6f2e9", size * 0.0105], ["#17151a", size * 0.0035]] as const) {
      const edge = (sign: number) =>
        points.map(([x, y], index): Point => {
          const thick = sign * wide * thin * (1 - index / STEPS) * (0.6 + 0.8 * noise(slit * 50 + index * sign));
          return [x + normal[0] * thick, y + normal[1] * thick];
        });
      trace(ctx, [...edge(1), ...edge(-1).reverse()]);
      ctx.fillStyle = color;
      ctx.fill();
    }
  }

  // Le trou.
  ctx.globalCompositeOperation = "destination-out";
  // Le trait déborde un peu : deux morceaux de trou voisins se rejoignent sans laisser de fil entre eux.
  ctx.lineWidth = size * 0.02;
  ctx.lineJoin = "round";
  for (const { left, right, fold, ux, uy } of flaps) {
    if (fold < 1) continue;
    // Le bord plié est un peu bombé, comme du papier qui s'enroule.
    const bulge: Point = [ux * fold * 1.03, uy * fold * 1.03];
    trace(ctx, [...left, bulge, ...[...right].reverse()]);
    ctx.fill();
    ctx.stroke();
  }
  ctx.globalCompositeOperation = "source-over";

  // Les lambeaux repliés, avec leur ombre. Le plus ouvert d'abord : les autres passent dessus.
  const roll = size * 0.3;
  for (const { left, right, fold, ux, uy } of [...flaps].sort((a, b) => b.fold - a.fold)) {
    if (fold < 1) continue;
    // Un long lambeau s'enroule sur lui-même : ce qui dépasse ne s'étale plus.
    const turn = ([x, y]: Point): Point => {
      const m = Math.max(0, fold - (x * ux + y * uy));
      const out = m + roll * 0.85 * (1 - Math.exp(-m / roll));
      return [x + ux * out, y + uy * out];
    };
    const tip = roll * 0.85 * (1 - Math.exp(-fold / roll));
    const paper = ctx.createLinearGradient(ux * fold, uy * fold, ux * (fold + tip), uy * (fold + tip));
    paper.addColorStop(0, "#8f897d");
    paper.addColorStop(0.12, "#d9d3c6");
    paper.addColorStop(0.34, "#fffdf8");
    paper.addColorStop(0.7, "#ece6da");
    paper.addColorStop(1, "#cfc8ba");
    trace(ctx, [...left, ...[...right].reverse()].map(turn));
    ctx.save();
    ctx.shadowColor = "rgb(0 0 0 / 0.6)";
    ctx.shadowBlur = size * 0.05;
    ctx.shadowOffsetX = ux * size * 0.015;
    ctx.shadowOffsetY = uy * size * 0.015 + size * 0.012;
    ctx.fillStyle = paper;
    ctx.fill();
    ctx.restore();
  }

  // La fin en fondu : le papier s'efface en sortant, au lieu de passer en éclair blanc le long des bords.
  const fade = ramp(progress, 0.55, 0.92);
  if (fade > 0) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = `rgb(0 0 0 / ${fade})`;
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = "source-over";
  }
}
