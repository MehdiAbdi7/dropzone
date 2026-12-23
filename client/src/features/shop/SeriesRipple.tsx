"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { playRipple, sharpestCover } from "./ripple";

// L'ancienne affiche qui se change en la nouvelle comme à la surface de l'eau (dessin : ripple.ts). `image` : l'ancienne,
// déjà à l'écran. `morph` : la nouvelle est aussi une seule image, l'eau la déforme ; sinon elle apparaît par transparence.
// Donner une `key` par passage. Sans WebGL, `onDone` est appelé tout de suite et le fondu ordinaire prend le relais.
export default function SeriesRipple({ image, morph, onDone }: { image: HTMLImageElement; morph: boolean; onDone: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  // `useLayoutEffect` : la première image est dessinée avant l'affichage, donc la nouvelle affiche ne passe jamais devant.
  useLayoutEffect(() => {
    const box = host.current;
    if (!box) return;
    const screen = box.closest(".stage-screen");
    return playRipple(box, {
      before: image,
      next: () => (morph ? sharpestCover(screen) : null),
      ms: 1300,
      // Un point et demi par pixel au plus : l'image bouge, au-delà un téléphone travaille pour rien.
      density: Math.min(1.5, window.devicePixelRatio),
      onDone: () => done.current(),
    });
  }, [image, morph]);

  return <div ref={host} aria-hidden="true" className="stage-ripple" />;
}
