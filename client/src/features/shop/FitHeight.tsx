"use client";

import { useEffect, useRef, type ReactNode } from "react";

const DESKTOP = "(min-width: 1024px) and (orientation: landscape)";
const MIN_ZOOM = 0.65;

// Sur ordinateur, la fiche a une hauteur fixe et ne doit pas défiler (26/12, demande de Mehdi). Un appareil avec beaucoup de pièces
// changées, de défauts et de limites dépasse sur un écran bas : son bloc rapetisse juste assez pour tenir. Sur téléphone, rien ne
// change : la page défile.
export default function FitHeight({ className, children }: { className: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const block = ref.current;
    const frame = block?.closest<HTMLElement>(".card-tabs-panels");
    if (!block || !frame || typeof ResizeObserver === "undefined") return;
    const fit = () => {
      block.style.zoom = "";
      if (!window.matchMedia(DESKTOP).matches) return;
      for (let zoom = 0.95; frame.scrollHeight > frame.clientHeight + 1 && zoom >= MIN_ZOOM; zoom -= 0.05) {
        block.style.zoom = zoom.toFixed(2);
      }
    };
    // Le cadre change de taille avec la fenêtre, le bloc devient visible quand on revient sur son onglet.
    const observer = new ResizeObserver(fit);
    observer.observe(frame);
    if (block.parentElement) observer.observe(block.parentElement);
    return () => observer.disconnect();
  });
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
