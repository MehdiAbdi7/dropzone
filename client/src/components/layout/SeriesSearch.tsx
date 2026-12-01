"use client";

import { useEffect, useRef, useState } from "react";
import { SearchIcon } from "@/components/ui/icons";
import SeriesSearchBox from "@/features/shop/SeriesSearchBox";

// La loupe de l'en-tête (01/12) : seulement l'icône dans la barre. Un clic ouvre une fenêtre sous l'en-tête avec le champ,
// et la liste des séries descend sous le champ (SeriesSearchBox). Échap, un clic ailleurs ou le choix d'une série la ferment.
export default function SeriesSearch() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function closeOnOutsideClick(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, [open]);

  return (
    <div ref={rootRef}>
      <button
        type="button"
        className="icon-btn"
        aria-label="Chercher un modèle"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <SearchIcon />
      </button>
      {/* Le panneau se place sous tout l'en-tête (le <header> est positionné) et en descend avec un déroulé. */}
      {open ? (
        <div className="search-drop absolute inset-x-0 top-full z-20 border-b border-line bg-bg py-4">
          <div className="container-page">
            <SeriesSearchBox autoFocus onDone={() => setOpen(false)} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
