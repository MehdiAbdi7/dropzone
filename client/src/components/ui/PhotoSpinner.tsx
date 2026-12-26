"use client";

import { useEffect, useRef, useState } from "react";

// La roue d'une photo qui tarde (26/12, demande de Mehdi). Posée dans le cadre de la photo, elle regarde ses images : tant que l'une
// n'est pas arrivée, elle est allumée. Elle ne se voit qu'après un court instant (CSS, `.photo-spinner`) : une photo rapide ne la
// montre jamais. Seulement à l'écran : les cartes plus bas, pas encore chargées, ne tournent pas pour rien. `busy` : la photo est
// attendue sans être encore posée dans le cadre (le manège d'une carte).
export default function PhotoSpinner({ busy = false }: { busy?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [loading, setLoading] = useState(false);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const frame = ref.current?.parentElement;
    if (!frame) return;
    // Une image cassée compte comme arrivée (`complete`) : la roue ne tourne pas sans fin.
    const look = () => setLoading([...frame.querySelectorAll("img")].some((image) => !image.complete));
    look();
    // `load` et `error` ne remontent pas : on les prend à la descente (`true`).
    frame.addEventListener("load", look, true);
    frame.addEventListener("error", look, true);
    const changes = new MutationObserver(look);
    changes.observe(frame, { childList: true, subtree: true, attributes: true, attributeFilter: ["src", "srcset"] });
    const sight = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting));
    sight.observe(frame);
    return () => {
      frame.removeEventListener("load", look, true);
      frame.removeEventListener("error", look, true);
      changes.disconnect();
      sight.disconnect();
    };
  }, []);

  return <span ref={ref} aria-hidden="true" className="photo-spinner" data-on={seen && (loading || busy) ? "" : undefined} />;
}
