"use client";

import { type CSSProperties, type KeyboardEvent, type ReactNode, useId, useState } from "react";
import { useTabSwitch } from "@/lib/useTabSwitch";
import { wrapIndex } from "./colorViewerRules";

export type CardTab = {
  label: string;
  // Un nom plus court pour un téléphone, quand le vrai est long.
  short?: string;
  // Sur téléphone et tablette, pas d'onglet : le contenu suit directement les autres (26/12, demande de Mehdi, pour la livraison).
  follows?: boolean;
  content: ReactNode;
};

// Les détails d'une fiche en onglets (26/12, demande de Mehdi : « un truc pro » à la place d'un long tableau qui faisait défiler),
// avec la pastille qui glisse des derniers arrivages. Les panneaux cachés restent dans la page (CSS) : un lecteur d'écran les relie à
// leur onglet, et la recherche Google lit toute la fiche.
export default function CardTabs({ tabs }: { tabs: CardTab[] }) {
  const id = useId();
  const labels = tabs.map((tab) => tab.label);
  const [picked, setPicked] = useState(labels[0]);
  // Un autre appareil peut ne pas avoir l'onglet choisi : on revient au premier.
  const chosen = labels.includes(picked) ? picked : labels[0];
  // Un seul onglet resterait sur téléphone : pas de choix à faire, son nom devient un titre.
  const single = tabs.filter((tab) => !tab.follows).length === 1;
  const { direction, row, pill } = useTabSwitch(labels, chosen);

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
    <div className="card-tabs" data-single={single ? "" : undefined}>
      <div ref={row} role="tablist" aria-label="Détails de l'appareil" className="segmented arrival-tabs">
        <span ref={pill} className="arrival-pill" aria-hidden="true" />
        {tabs.map(({ label, short, follows }, index) => (
          <button
            key={label}
            type="button"
            role="tab"
            id={`${id}-tab-${index}`}
            aria-controls={`${id}-panel-${index}`}
            aria-selected={label === chosen}
            data-follows={follows ? "" : undefined}
            tabIndex={label === chosen ? 0 : -1}
            onClick={() => setPicked(label)}
            onKeyDown={onKeyDown}
          >
            {short ? (
              <>
                <span className="sm:hidden">{short}</span>
                <span className="max-sm:hidden">{label}</span>
              </>
            ) : (
              label
            )}
          </button>
        ))}
      </div>
      <div className="card-tabs-panels" style={{ "--from": direction } as CSSProperties}>
        {tabs.map(({ label, follows, content }, index) => (
          <div
            key={label}
            role="tabpanel"
            id={`${id}-panel-${index}`}
            aria-labelledby={`${id}-tab-${index}`}
            data-shown={label === chosen ? "" : undefined}
            data-follows={follows ? "" : undefined}
          >
            {/* Seulement sur téléphone et tablette, quand le nom n'est plus dans les onglets (card-tabs.css). */}
            {follows || single ? <h3>{label}</h3> : null}
            {content}
          </div>
        ))}
      </div>
    </div>
  );
}
