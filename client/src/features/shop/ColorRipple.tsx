"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { playRipple } from "./ripple";

const COLOR_RIPPLE_MS = 650;

// La photo telle qu'elle est à l'écran, posée au même endroit dans une image transparente de la taille du cadre : l'eau n'a plus
// qu'à passer de l'une à l'autre. `shown` donne les marges et les couleurs d'ombre écrites dans la feuille de style.
function posed(image: HTMLImageElement, shown: Element, density: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  const style = getComputedStyle(shown);
  const box = { width: (shown as HTMLElement).offsetWidth, height: (shown as HTMLElement).offsetHeight };
  canvas.width = Math.round(box.width * density);
  canvas.height = Math.round(box.height * density);
  const pen = canvas.getContext("2d");
  if (!pen) return canvas;
  const pad = { top: parseFloat(style.paddingTop), right: parseFloat(style.paddingRight), bottom: parseFloat(style.paddingBottom), left: parseFloat(style.paddingLeft) };
  // Comme `object-fit: contain` et `object-position: bottom`.
  const room = { width: box.width - pad.left - pad.right, height: box.height - pad.top - pad.bottom };
  const scale = Math.min(room.width / image.naturalWidth, room.height / image.naturalHeight);
  const size = { width: image.naturalWidth * scale, height: image.naturalHeight * scale };
  pen.scale(density, density);
  // Les deux ombres de la photo (utilities.css, « L'ombre portée suit la silhouette »), la large d'abord. Le flou d'une ombre de
  // canevas vaut deux fois celui de `drop-shadow`, et ne suit pas l'échelle.
  for (const [color, down, blur] of [["--photo-shadow-far", 8, 10], ["--photo-shadow-near", 3, 2]] as const) {
    pen.shadowColor = style.getPropertyValue(color);
    pen.shadowOffsetY = down * density;
    pen.shadowBlur = blur * 2 * density;
    pen.drawImage(image, pad.left + (room.width - size.width) / 2, pad.top + room.height - size.height, size.width, size.height);
  }
  return canvas;
}

// La couleur du téléphone qui change comme à la surface de l'eau (23/12, demande de Mehdi) : la même eau que les séries, en plus
// court et plus doux, car on essaie souvent plusieurs couleurs d'affilée. L'onde part du bas, du côté du rond choisi (`from`, de
// -0.5 à gauche à 0.5 à droite). Donner une `key` par passage. Sans WebGL, `onDone` est appelé tout de suite.
export default function ColorRipple({ before, after, from, onDone }: { before: HTMLImageElement; after: HTMLImageElement; from: number; onDone: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  // `useLayoutEffect` : la première image est dessinée avant l'affichage, la nouvelle photo ne passe donc jamais devant.
  useLayoutEffect(() => {
    const box = host.current;
    const shown = box?.parentElement?.querySelector(".viewer-layer[data-front] img");
    if (!box || !shown) {
      done.current();
      return;
    }
    const density = Math.min(2, window.devicePixelRatio);
    const next = posed(after, shown, density);
    return playRipple(box, {
      before: posed(before, shown, density),
      next: () => next,
      ms: COLOR_RIPPLE_MS,
      density,
      origin: [from, -0.5],
      strength: 0.6,
      onDone: () => done.current(),
    });
  }, [before, after, from]);

  return <div ref={host} aria-hidden="true" className="viewer-ripple" />;
}
