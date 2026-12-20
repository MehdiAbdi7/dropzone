"use client";

import { useEffect, useRef, useState } from "react";

// Le temps que met une jauge à monter jusqu'à sa valeur : assez lent pour que le client voie les couleurs passer (20/12).
const DURATION_MS = 2400;

// Une valeur qui monte de 0 à `target`, pour la roue de la note d'état et la jauge de batterie (20/12). La montée part
// quand l'élément (`ref`) est à l'écran en entier, pas au chargement de la page : sinon elle se jouait sans être vue.
export function useCountUp<T extends Element>(target: number) {
  const ref = useRef<T>(null);
  const [value, setValue] = useState(0);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let frame = 0;
    let start: number | null = null;
    // Réduction des animations demandée, ou navigateur sans observateur : la valeur finale, tout de suite.
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || typeof IntersectionObserver === "undefined";

    const step = (now: number) => {
      start ??= now;
      const progress = still ? 1 : Math.min((now - start) / DURATION_MS, 1);
      // Départ et arrivée en douceur.
      const eased = progress < 0.5 ? 2 * progress * progress : 1 - (-2 * progress + 2) ** 2 / 2;
      setValue(progress === 1 ? target : target * eased);
      if (progress < 1) frame = requestAnimationFrame(step);
    };

    if (still) {
      frame = requestAnimationFrame(step);
      return () => cancelAnimationFrame(frame);
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        frame = requestAnimationFrame(step);
      },
      { threshold: 1 },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [target]);

  return [ref, value] as const;
}
