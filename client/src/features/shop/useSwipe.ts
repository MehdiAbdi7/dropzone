"use client";

import { type PointerEvent as ReactPointerEvent, useEffect, useRef } from "react";

const SWIPE = 40;

// Glisser (doigt ou souris) sur la photo d'une visionneuse : plus de 40 px d'écart passe à la suivante (1) ou à la précédente
// (-1). Le début est posé sur le cadre, la fin est écoutée sur la fenêtre : le geste peut finir hors du cadre.
// `pointercancel` : un défilement vertical commencé sur la photo (`touch-action: pan-y`) envoie `pointercancel` et jamais
// `pointerup`. Sans l'effacer, le départ restait mémorisé et un toucher ailleurs, plus tard, faisait avancer.
export function useSwipe(onSwipe: (delta: 1 | -1) => void) {
  const start = useRef<number | null>(null);
  const latest = useRef(onSwipe);
  useEffect(() => {
    latest.current = onSwipe;
  });
  useEffect(() => {
    function onUp(event: PointerEvent) {
      if (start.current === null) return;
      const dx = event.clientX - start.current;
      start.current = null;
      if (Math.abs(dx) > SWIPE) latest.current(dx < 0 ? 1 : -1);
    }
    function onCancel() {
      start.current = null;
    }
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    return () => {
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
    };
  }, []);
  return (event: ReactPointerEvent) => {
    // Un toucher sur une flèche n'est pas le début d'un glissement (on avançait de deux).
    start.current = (event.target as HTMLElement).closest(".viewer-arrow, .media-nav") ? null : event.clientX;
  };
}
