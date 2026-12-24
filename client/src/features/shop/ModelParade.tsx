"use client";

import { type PointerEvent, type ReactNode, useRef, useState } from "react";
import { ChevronDownIcon } from "@/components/ui/icons";
import type { Match } from "./deviceSearch";
import ModelMoment from "./ModelMoment";
import { placeOf, seriesAround } from "./parade";
import { backToResults, RESULTS_TITLE } from "./ResultList";
import { pagesOf } from "./results";

// Le doigt a assez glissé, et plus sur le côté que vers le haut ou le bas : on passe au modèle suivant.
const SWIPE = 40;

// Les résultats un modèle à la fois (24/12, idée de Mehdi), dans l'ordre du tri : le prix qui les range est écrit sous leur nom. Les
// flèches et le doigt passent d'un modèle à l'autre ; les deux boutons du bas ouvrent une série d'à côté (parade.ts). Le bloc reste fixe : un modèle s'efface et le suivant
// apparaît à la même place (24/12, demande de Mehdi : tout ce qui traversait l'écran donnait le tournis).
export default function ModelParade({
  title,
  models,
  all,
  page: wanted,
  seriesName,
  onPage,
  onSeries,
  children,
}: {
  // Dit aux lecteurs d'écran.
  title: string;
  // Les modèles où mènent les flèches : ceux de la série choisie dans les filtres, sinon tous.
  models: Match[];
  // Tous, pour trouver les séries d'à côté.
  all: Match[];
  page: number;
  seriesName: (device: Match) => string | undefined;
  onPage: (page: number) => void;
  // Une autre série, par son premier modèle.
  onSeries: (first: Match) => void;
  // Sa carte, neuf et occasion.
  children: (device: Match) => ReactNode;
}) {
  const { page } = pagesOf(models.length, wanted, 1);
  const here = models[page - 1];
  const { before, after } = seriesAround(all, here);
  // Celui qu'on vient de quitter reste dessiné le temps de s'effacer (`moment-out`, model-parade.css).
  const [trail, setTrail] = useState<{ here: Match; last: Match | null }>({ here, last: null });
  if (trail.here.slug !== here.slug) setTrail({ here, last: trail.here });
  // Le même, à jour : `all` est refait à chaque page.
  const last = trail.last && (all.find(({ slug }) => slug === trail.last?.slug) ?? trail.last);
  // Ceux d'à côté sont prêts, invisibles : leurs photos sont déjà là quand leur tour vient. Les nouveaux voisins ne se préparent
  // qu'une fois le fondu fini (`settled`), sinon un petit téléphone saccade pendant l'animation.
  const [settled, setSettled] = useState(here.slug);
  const at = models.findIndex(({ slug }) => slug === settled);
  const ready = [here, last, ...(at < 0 ? [] : [models[at - 1], models[at], models[at + 1]])].filter((one, index, list): one is Match => !!one && list.findIndex((other) => other?.slug === one.slug) === index);
  const stateOf = ({ slug }: Match) => (slug === here.slug ? (last ? "enters" : "here") : slug === last?.slug ? "leaves" : "near");

  // Au doigt : le fondu part dès que le geste est clair, une fois par geste.
  const touch = useRef<{ x: number; y: number } | null>(null);
  function follow({ clientX, clientY }: PointerEvent) {
    if (!touch.current) return;
    const across = clientX - touch.current.x;
    if (Math.abs(across) < SWIPE || Math.abs(across) < Math.abs(clientY - touch.current.y) * 1.5) return;
    touch.current = null;
    const to = across < 0 ? page + 1 : page - 1;
    if (models[to - 1]) onPage(to);
  }

  // De chaque côté du bloc (24/12, demande de Mehdi : plus de pagination ici). Une flèche n'est là que s'il y a un modèle de son côté.
  const arrow = (to: number, side: "before" | "after", label: string) =>
    models[to - 1] ? (
      <button type="button" className="parade-arrow" data-side={side} aria-label={label} onClick={() => onPage(to)}>
        <ChevronDownIcon size={20} className={side === "before" ? "rotate-90" : "-rotate-90"} />
      </button>
    ) : null;
  function openSeries(first: Match) {
    onSeries(first);
    backToResults();
  }
  // Toujours les deux, grisé quand il n'y a rien de ce côté : aucun des deux ne vient se mettre sous le doigt à la place de l'autre.
  const seriesButton = (first: Match | null, side: "before" | "after", label: string) => {
    const name = first ? `Série ${seriesName(first) ?? "Autres"}` : label;
    return (
      <button type="button" className="series-step" data-side={side} disabled={!first} aria-label={first ? `${label} : ${name}` : label} onClick={() => first && openSeries(first)}>
        <ChevronDownIcon size={16} className={side === "before" ? "rotate-90" : "-rotate-90"} />
        <span>{name}</span>
      </button>
    );
  };

  return (
    <section aria-labelledby={RESULTS_TITLE} className="shop-results parade">
      <h2 id={RESULTS_TITLE} aria-live="polite" className="sr-only">
        {title}
      </h2>
      <div className="parade-stage">
        {arrow(page - 1, "before", "Modèle précédent")}
        {arrow(page + 1, "after", "Modèle suivant")}
        <div className="parade-frame neon-deco">
          <ul
            className="parade-models"
            onPointerDown={({ pointerType, clientX: x, clientY: y }) => {
              touch.current = pointerType === "mouse" ? null : { x, y };
            }}
            onPointerMove={follow}
          >
            {ready.map((device) => (
              <li key={device.slug} data-state={stateOf(device)} inert={device.slug !== here.slug} onAnimationEnd={({ animationName }) => animationName === "moment-in" && setSettled(device.slug)}>
                <ModelMoment device={device} series={seriesName(device)} rank={placeOf(models, device.slug)} count={models.length}>
                  {children(device)}
                </ModelMoment>
              </li>
            ))}
          </ul>
        </div>
        {before || after ? (
          <div className="parade-series">
            {seriesButton(before, "before", "Précédente")}
            {seriesButton(after, "after", "Suivante")}
          </div>
        ) : null}
      </div>
    </section>
  );
}
