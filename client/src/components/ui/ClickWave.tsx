"use client";

import { useEffect, useRef } from "react";

const SIZE = 120;
// Un doigt qui bouge plus que ça fait défiler ou glisser : ce n'est pas un toucher.
const TAP_SLOP = 10;

// La vague, écrite dans deux images de SIZE × SIZE :
// - `bend` : de combien décaler la page en chaque point, en largeur dans le rouge et en hauteur dans le vert (128 : rien). Le
//   filtre du navigateur (`feDisplacementMap`) s'en sert pour déformer ce qui est dessous ;
// - `light` : le reflet, clair sur la pente tournée vers le haut à gauche, sombre sur l'autre.
function drawWave() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const pen = canvas.getContext("2d");
  if (!pen) return null;
  const bend = pen.createImageData(SIZE, SIZE);
  const light = pen.createImageData(SIZE, SIZE);
  for (let i = 0; i < SIZE * SIZE; i++) {
    const x = ((i % SIZE) + 0.5) / (SIZE / 2) - 1;
    const y = (Math.floor(i / SIZE) + 0.5) / (SIZE / 2) - 1;
    const far = Math.hypot(x, y);
    const angle = Math.atan2(y, x);
    // Une seule ondulation, au bord irrégulier : un cercle parfait ferait « goutte ».
    const from = far * (1 + 0.09 * Math.sin(angle * 2 + 0.8) + 0.05 * Math.sin(angle * 3 + 2)) - 0.56;
    const slope = Math.sin(from * 10) * Math.exp(-((from / 0.2) ** 2)) * Math.max(0, 1 - far ** 6);
    bend.data.set([128 + (x / far) * slope * 127, 128 + (y / far) * slope * 127, 128, 255], i * 4);
    const shine = (slope * (x + y)) / far / Math.SQRT2;
    light.data.set(shine > 0 ? [215, 232, 255, shine * 105] : [6, 14, 44, -shine * 75], i * 4);
  }
  const [bendUrl, lightUrl] = [bend, light].map((image) => {
    pen.putImageData(image, 0, 0);
    return canvas.toDataURL();
  });
  return { bendUrl, lightUrl };
}

// Une petite vague à l'endroit du clic ou du toucher (23/12, demande de Mehdi), dans toute la boutique. Mouvement : click-wave.css.
// Elle ne reçoit aucun clic et ne retarde rien. Pas au back-office : on y clique toute la journée.
export default function ClickWave() {
  const bend = useRef<SVGFEImageElement>(null);

  useEffect(() => {
    const wave = drawWave();
    if (!wave) return;
    const { bendUrl, lightUrl } = wave;
    bend.current?.setAttribute("href", bendUrl);
    let down: { id: number; x: number; y: number } | null = null;
    let shown: HTMLElement | null = null;

    function press(event: PointerEvent) {
      down = event.isPrimary && event.button === 0 ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null;
    }
    // Au relâchement : quand le doigt fait défiler la page, le navigateur annule le toucher et on n'arrive jamais ici.
    function release(event: PointerEvent) {
      const start = down;
      down = null;
      if (!start || start.id !== event.pointerId || Math.hypot(event.clientX - start.x, event.clientY - start.y) > TAP_SLOP) return;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      // Une seule vague à la fois.
      shown?.remove();
      const spot = document.createElement("span");
      shown = spot;
      spot.className = "click-wave";
      spot.setAttribute("aria-hidden", "true");
      spot.style.left = `${event.clientX}px`;
      spot.style.top = `${event.clientY}px`;
      spot.style.backgroundImage = `url(${lightUrl})`;
      spot.addEventListener("animationend", () => spot.remove());
      // Une fenêtre ouverte (<dialog>) passe devant toute la page : la vague se pose alors dedans.
      const dialog = event.target instanceof Element ? event.target.closest("dialog[open]") : null;
      (dialog ?? document.body).append(spot);
    }
    document.addEventListener("pointerdown", press, true);
    document.addEventListener("pointerup", release, true);
    return () => {
      document.removeEventListener("pointerdown", press, true);
      document.removeEventListener("pointerup", release, true);
      shown?.remove();
    };
  }, []);

  return (
    <svg aria-hidden="true" width="0" height="0" className="absolute">
      <filter id="click-wave" x="0" y="0" width={SIZE} height={SIZE} filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
        <feImage ref={bend} x="0" y="0" width={SIZE} height={SIZE} result="bend" />
        <feDisplacementMap in="SourceGraphic" in2="bend" scale="9" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
}
