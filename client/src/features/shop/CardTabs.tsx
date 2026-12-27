"use client";

import { type CSSProperties, type KeyboardEvent, type ReactNode, useId, useRef, useState } from "react";
import { useFitPanel } from "@/lib/useFitPanel";
import { useTabSwitch } from "@/lib/useTabSwitch";
import { wrapIndex } from "./colorViewerRules";

export type CardTab = {
  label: string;
  content: ReactNode;
};

// Les détails d'une fiche : en onglets sur ordinateur (26/12, demande de Mehdi), avec la pastille qui glisse des derniers
// arrivages ; sur téléphone et tablette debout, aucun onglet, tout se suit sur une page, chaque partie sous son titre. Les panneaux cachés restent dans la page (CSS) : un lecteur d'écran les relie à
// leur onglet, et la recherche Google lit toute la fiche.
export default function CardTabs({ tabs }: { tabs: CardTab[] }) {
  const id = useId();
  const labels = tabs.map((tab) => tab.label);
  const [picked, setPicked] = useState(labels[0]);
  // Un autre appareil peut ne pas avoir l'onglet choisi : on revient au premier.
  const chosen = labels.includes(picked) ? picked : labels[0];
  const { direction, row, pill } = useTabSwitch(labels, chosen);
  const panels = useRef<HTMLDivElement>(null);
  useFitPanel(panels);

  // Les flèches passent d'un onglet à l'autre, comme le veut la norme d'accessibilité des onglets.
  function onKeyDown(event: KeyboardEvent) {
    const delta = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    const next = wrapIndex(labels.length, labels.indexOf(chosen), delta);
    setPicked(labels[next]);
    row.current?.querySelectorAll("button")[next]?.focus();
  }

  return (
    <div className="card-tabs">
      <div ref={row} role="tablist" aria-label="Détails de l'appareil" className="segmented arrival-tabs">
        <span ref={pill} className="arrival-pill" aria-hidden="true" />
        {tabs.map(({ label }, index) => (
          <button
            key={label}
            type="button"
            role="tab"
            id={`${id}-tab-${index}`}
            aria-controls={`${id}-panel-${index}`}
            aria-selected={label === chosen}
            tabIndex={label === chosen ? 0 : -1}
            onClick={() => setPicked(label)}
            onKeyDown={onKeyDown}
          >
            {label}
          </button>
        ))}
      </div>
      <div ref={panels} className="card-tabs-panels" style={{ "--from": direction } as CSSProperties}>
        {tabs.map(({ label, content }, index) => (
          <div
            key={label}
            role="tabpanel"
            id={`${id}-panel-${index}`}
            aria-labelledby={`${id}-tab-${index}`}
            data-shown={label === chosen ? "" : undefined}
          >
            {/* Seulement sur téléphone et tablette, où il n'y a plus d'onglets (card-tabs.css). */}
            <h3>{label}</h3>
            {content}
          </div>
        ))}
      </div>
    </div>
  );
}
