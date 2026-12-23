// L'effet d'eau entre deux images, dessiné par la carte graphique (WebGL) : les affiches des séries (SeriesRipple) et les couleurs
// d'un appareil (ColorRipple). Une goutte tombe (`origin`) : une onde part vers les bords, l'ancienne image ondule et se fond dans
// la nouvelle derrière elle, puis l'eau se calme.
//
// Le « shader » est un petit programme que la carte graphique exécute pour chaque point du canevas. Il ne dessine pas une
// forme : il répond à la question « quelle couleur ici ? » en allant lire les deux images un peu à côté du point, comme un
// fond de piscine vu à travers la surface.
const VERTEX = `
attribute vec2 corner;
varying vec2 at;
void main() {
  at = corner * 0.5 + 0.5;
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

const FRAGMENT = `
precision highp float;
varying vec2 at;
uniform sampler2D before;
uniform sampler2D after;
uniform vec2 beforeScale;
uniform vec2 afterScale;
uniform float hasAfter; // 0 : la nouvelle affiche n'est pas une image, elle apparaît par transparence
uniform vec2 origin; // où tombe la goutte : (0, 0) au centre, (0, -0.5) au milieu du bas
uniform float force; // 1 : les vagues des séries, moins : plus douces
uniform float ratio;
uniform float time; // de 0 à 1

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
// Un hasard doux, sans cassure : les remous de l'eau.
float swirl(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(cell), hash(cell + vec2(1.0, 0.0)), f.x), mix(hash(cell + vec2(0.0, 1.0)), hash(cell + 1.0), f.x), f.y) - 0.5;
}

void main() {
  vec2 p = (at - 0.5 - origin) * vec2(ratio, 1.0);
  float far = length(p);
  vec2 outward = far > 0.0001 ? p / far : vec2(0.0);

  // L'onde avance vite puis ralentit ; à la fin, elle a dépassé les coins.
  float reach = length(vec2(ratio, 1.0) * (0.5 + abs(origin))) + 0.62;
  float front = (1.0 - pow(1.0 - time, 1.7)) * reach - 0.04;
  float behind = front - far;

  // Les cercles : forts près de l'onde, plus faibles derrière, éteints à la fin.
  float calm = 1.0 - smoothstep(0.45, 1.0, time);
  float strength = smoothstep(-0.05, 0.05, behind) * exp(-max(behind, 0.0) * 3.2) * calm;
  float wave = sin(behind * 34.0) * strength;

  // Le passage d'une affiche à l'autre, avec un bord irrégulier comme une flaque.
  vec2 drift = p * 3.2 + vec2(time * 0.9, -time * 0.6);
  float edge = swirl(drift) * 0.26 + swirl(drift * 2.3 + 7.0) * 0.1;
  float turned = smoothstep(0.0, 0.34, behind + edge);
  float melting = 4.0 * turned * (1.0 - turned);
  vec2 flow = vec2(swirl(drift * 1.6 + 3.0), swirl(drift * 1.6 + 19.0)) * 0.09 * melting;

  vec2 bend = (outward * wave * 0.03 + flow) * force / vec2(ratio, 1.0);
  vec4 old = texture2D(before, (at + bend - 0.5) * beforeScale + 0.5);
  vec4 fresh = texture2D(after, (at + bend * 0.7 - 0.5) * afterScale + 0.5) * hasAfter;

  // La lumière sur la pente des vagues, tournée vers le haut à gauche.
  float slope = cos(behind * 34.0) * strength * dot(outward, normalize(vec2(-0.6, 0.8)));
  float shine = pow(max(slope, 0.0), 2.0) * 0.5 * force;
  float shade = max(-slope, 0.0) * 0.16 * force;

  // Couleurs déjà multipliées par l'opacité, comme le navigateur les attend.
  vec4 water = mix(old, fresh, turned);
  gl_FragColor = vec4(min(water.rgb * (1.0 - shade) + vec3(0.82, 0.9, 1.0) * shine * water.a, water.a), water.a);
}`;

// Comme `object-fit: cover` : la part de l'image visible en largeur et en hauteur (1 : tout).
export function coverScale(boxRatio: number, imageRatio: number): [number, number] {
  return [Math.min(1, boxRatio / imageRatio), Math.min(1, imageRatio / boxRatio)];
}

// La plus nette des images déjà chargées de l'affiche montrée (la grande est écrite après la petite).
export function sharpestCover(screen: Element | null | undefined): HTMLImageElement | null {
  const images = [...(screen?.querySelectorAll<HTMLImageElement>(".stage-cover[data-on] img") ?? [])];
  return images.filter((image) => image.complete && image.naturalWidth > 0).at(-1) ?? null;
}

// Une image de la page, ou un dessin déjà composé.
type Picture = HTMLImageElement | HTMLCanvasElement;
const shapeOf = (picture: Picture) => (picture instanceof HTMLImageElement ? picture.naturalWidth / picture.naturalHeight : picture.width / picture.height);

// Prépare le canevas. Rend de quoi dessiner un instant et de quoi tout libérer, ou `null` si l'appareil n'a pas WebGL.
function createRipple(canvas: HTMLCanvasElement, before: Picture, origin: [number, number], strength: number) {
  const gl = canvas.getContext("webgl", { antialias: false, depth: false });
  if (!gl) return null;
  const free = () => gl.getExtension("WEBGL_lose_context")?.loseContext();

  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    free();
    return null;
  }
  gl.useProgram(program);

  // Un seul triangle, plus grand que le canevas : il le couvre en entier.
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "corner");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const ratio = canvas.width / canvas.height;
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.uniform1f(uniform("ratio"), ratio);
  gl.uniform2f(uniform("origin"), ...origin);
  gl.uniform1f(uniform("force"), strength);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

  // Envoie une image à la carte graphique, à la place 0 (l'ancienne) ou 1 (la nouvelle).
  function load(slot: 0 | 1, name: "before" | "after", image: Picture) {
    if (!gl) return;
    gl.activeTexture(gl.TEXTURE0 + slot);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.uniform1i(uniform(name), slot);
    gl.uniform2f(uniform(`${name}Scale`), ...coverScale(ratio, shapeOf(image)));
  }
  load(0, "before", before);
  // Tant que la nouvelle n'est pas là, sa place pointe sur l'ancienne (et `hasAfter` vaut 0).
  gl.uniform1i(uniform("after"), 0);

  const time = uniform("time");
  const hasAfter = uniform("hasAfter");
  let shown: Picture | null = null;
  return {
    free,
    draw(progress: number, after: Picture | null) {
      if (after && after !== shown) {
        load(1, "after", after);
        gl.uniform1f(hasAfter, 1);
        shown = after;
      }
      gl.uniform1f(time, progress);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

// Joue l'eau dans `box`, de `before` à `next()`. Rend de quoi l'arrêter et tout libérer. Sans WebGL, `onDone` est appelé tout de
// suite et le fondu ordinaire prend le relais.
export function playRipple(
  box: HTMLElement,
  { before, next, ms, density, origin = [0, 0], strength = 1, onDone }: {
    before: Picture;
    // Relue à chaque image : si la grande affiche finit de charger en route, elle remplace la petite. `null` : pas une image.
    next: () => Picture | null;
    ms: number;
    // Points du canevas par pixel de la page.
    density: number;
    origin?: [number, number];
    strength?: number;
    onDone: () => void;
  },
): (() => void) | undefined {
  // Le canevas est créé ici, pas dans le JSX : une fois libéré, il ne peut plus servir, il en faut un neuf à chaque départ.
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(box.offsetWidth * density);
  canvas.height = Math.round(box.offsetHeight * density);
  const ripple = createRipple(canvas, before, origin, strength);
  if (!ripple) {
    onDone();
    return;
  }
  box.append(canvas);
  ripple.draw(0, next());
  let start: number | null = null;
  let frame = requestAnimationFrame(function step(now) {
    start ??= now;
    const progress = (now - start) / ms;
    if (progress >= 1) {
      onDone();
      return;
    }
    ripple.draw(progress, next());
    frame = requestAnimationFrame(step);
  });
  return () => {
    cancelAnimationFrame(frame);
    canvas.remove();
    ripple.free();
  };
}
