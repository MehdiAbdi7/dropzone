"use client";

import { useEffect } from "react";
import { syncedStart } from "@/lib/neonSync";

const NAMES = ["neon-pulse", "neon-corner"];

// Tous les néons montent et baissent ensemble (20/12, remarque de Mehdi) : traits du hero, des sections, des produits et
// des coins de cartes. Les animations restent en CSS (hero-intro.css), on ne fait que caler leur départ. Ne dessine rien.
export default function NeonSync() {
  useEffect(() => {
    if (typeof document.getAnimations !== "function") return;

    const sync = () => {
      const now = document.timeline.currentTime;
      if (typeof now !== "number") return;
      for (const animation of document.getAnimations()) {
        const { animationName } = animation as CSSAnimation;
        // En pause (écran de chargement) : on n'y touche pas, donner un départ la relancerait.
        if (!NAMES.includes(animationName) || animation.playState !== "running" || typeof animation.startTime !== "number") continue;
        const start = syncedStart(animation.startTime, Number(animation.effect?.getTiming().delay ?? 0), now);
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
