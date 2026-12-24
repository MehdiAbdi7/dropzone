"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";

// La barre d'achat d'une fiche. Sur téléphone et tablette, elle flotte au-dessus de la barre du bas tant que sa place est plus
// bas que l'écran, donc dès l'arrivée ; quand on atteint sa place, au bas du bloc, elle s'y pose et part avec lui (24/12, demandes
// de Mehdi). `sticky` ne sait pas le faire : il ne colle qu'une fois son bloc à l'écran. Sur ordinateur, rien de tout ça (CSS).
export default function BuyDock({ children }: { children: ReactNode }) {
  const slot = useRef<HTMLDivElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const [floating, setFloating] = useState(true);

  useEffect(() => {
    const place = slot.current;
    const bar = dock.current;
    if (!place || !bar || !("IntersectionObserver" in window)) return;
    // La place garde la hauteur de la barre quand celle-ci est partie flotter : sans ça, la page sautait.
    const size = new ResizeObserver(() => {
      place.style.minHeight = `${bar.offsetHeight}px`;
    });
    size.observe(bar);
    // La zone observée va de très haut au-dessus de l'écran jusqu'à la barre flottante (96 px du bas) : « pas dedans » veut dire
    // « la place est encore plus bas ».
    const reached = new IntersectionObserver(([entry]) => setFloating(!entry.isIntersecting), { rootMargin: "100000px 0px -96px 0px", threshold: 1 });
    reached.observe(place);
    return () => {
      size.disconnect();
      reached.disconnect();
    };
  }, []);

  return (
    <div ref={slot} className="buy-slot">
      <div ref={dock} className="buy-dock" data-floating={floating ? "" : undefined}>
        {children}
      </div>
    </div>
  );
}
