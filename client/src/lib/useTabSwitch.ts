"use client";

import { useDeferredValue, useEffect, useLayoutEffect, useRef, useState } from "react";

// La durée du glissement, la même que `.arrival-panel` (components.css).
const SLIDE_MS = 480;

// Le passage d'un onglet à l'autre (26/12, demande de Mehdi : « plus fluide ») : la bande quittée et la nouvelle glissent
// ENSEMBLE, sans vide entre les deux, et une pastille glisse sous les onglets. Aussi les onglets d'une fiche (CardTabs).
export function useTabSwitch(slugs: string[], chosen: string) {
  // La pastille part au toucher ; la nouvelle bande se construit juste après, sans le retarder.
  const deferred = useDeferredValue(chosen);
  const [view, setView] = useState<{ shown: string; left: string | null }>({ shown: chosen, left: null });
  if (view.shown !== deferred) setView({ shown: deferred, left: view.shown });
  const row = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);

  // La bande quittée reste le temps de sortir.
  useEffect(() => {
    if (!view.left) return;
    const timer = setTimeout(() => setView(({ shown }) => ({ shown, left: null })), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [view]);

  // La pastille prend la place et la largeur de l'onglet choisi, avant que l'écran soit dessiné.
  useLayoutEffect(() => {
    const zone = row.current;
    if (!zone) return;
    const place = () => {
      const tab = zone.querySelector<HTMLElement>(':is([aria-pressed="true"], [aria-selected="true"])');
      if (!tab || !pill.current) return;
      pill.current.style.width = `${tab.offsetWidth}px`;
      pill.current.style.translate = `${tab.offsetLeft}px 0`;
    };
    place();
    // Une police chargée, un téléphone tourné : la place change. Le glissement n'est permis qu'après la première pose.
    const sizes = new ResizeObserver(() => {
      place();
      zone.dataset.ready = "";
    });
    sizes.observe(zone);
    return () => sizes.disconnect();
  }, [chosen]);

  // Vers un onglet plus à droite, tout part à gauche.
  const direction = view.left !== null && slugs.indexOf(view.shown) < slugs.indexOf(view.left) ? -1 : 1;
  return { shown: view.shown, left: view.left, direction, row, pill };
}
