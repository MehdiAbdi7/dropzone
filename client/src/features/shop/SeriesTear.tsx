"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { drawTear, TEAR_MS } from "./tear";

// L'ancienne affiche qui se déchire, par-dessus la nouvelle (dessin : tear.ts). `image` : l'image déjà affichée, donc déjà
// chargée. Donner une `key` par déchirure. Un seul canevas, redessiné pendant 1,2 seconde, puis retiré par `onDone`.
export default function SeriesTear({ image, onDone }: { image: HTMLImageElement; onDone: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  // `useLayoutEffect` : la première image est dessinée avant l'affichage, donc la nouvelle affiche ne passe jamais devant.
  useLayoutEffect(() => {
    const board = canvas.current;
    const ctx = board?.getContext("2d");
    if (!board || !ctx) {
      done.current();
      return;
    }
    // Deux points par pixel au plus : au-delà, un téléphone travaille pour rien sur un dessin qui bouge.
    const density = Math.min(2, window.devicePixelRatio);
    board.width = Math.round(board.offsetWidth * density);
    board.height = Math.round(board.offsetHeight * density);
    drawTear(ctx, image, board.width, board.height, 0);
    let start: number | null = null;
    let frame = requestAnimationFrame(function step(now) {
      start ??= now;
      const progress = (now - start) / TEAR_MS;
      if (progress >= 1) {
        done.current();
        return;
      }
      drawTear(ctx, image, board.width, board.height, progress);
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [image]);

  return <canvas ref={canvas} aria-hidden="true" className="stage-tear" />;
}
