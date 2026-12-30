"use client";

import { useEffect } from "react";
import { followsClock, syncedStart } from "@/lib/neonSync";

const NAMES = ["neon-pulse", "neon-light", "neon-corner", "neon-wall"];

// Tous les néons montent et baissent ensemble (20/12, remarque de Mehdi) : traits du hero, des sections, des produits et
// des coins de cartes. Les animations restent en CSS (hero-intro.css), on ne fait que caler leur départ. Ne dessine rien.
export default function NeonSync() {
  useEffect(() => {
    if (typeof document.getAnimations !== "function") return;

    // Le départ du premier néon, sur lequel tous les autres se calent.
    let origin = 0;
    const sync = () => {
      const now = document.timeline.currentTime;
      if (typeof now !== "number") return;
      const neons = document.getAnimations().flatMap((animation) => {
        const { animationName, playState, startTime } = animation as CSSAnimation;
        // En pause (écran de chargement) : on n'y touche pas, donner un départ la relancerait.
        if (!NAMES.includes(animationName) || playState !== "running" || typeof startTime !== "number") return [];
        return [{ animation, startTime, delay: Number(animation.effect?.getTiming().delay ?? 0) }];
      });
      if (neons.length === 0) return;
      // Plus aucun néon sur l'horloge (première ouverture, nouvelle page) : elle repart avec le premier, sans attente.
      if (!neons.some(({ startTime, delay }) => followsClock(startTime, delay, origin))) {
        origin = neons[0].startTime + neons[0].delay;
      }
      for (const { animation, startTime, delay } of neons) {
        const start = syncedStart(startTime, delay, now, origin);
        if (start !== null) animation.startTime = start;
      }
    };

    // Une seule passe par image, même si des dizaines de cartes apparaissent en même temps.
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(sync);
    };
    // `animationstart` : une carte qui arrive (page suivante, liste filtrée, carrousel) est calée à son tour.
    const onStart = (event: AnimationEvent) => {
      if (NAMES.includes(event.animationName)) schedule();
    };
    schedule();
    document.addEventListener("animationstart", onStart, true);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("animationstart", onStart, true);
    };
  }, []);

  return null;
}
