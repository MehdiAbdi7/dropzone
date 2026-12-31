"use client";

import { type CSSProperties, type PointerEvent, type ReactNode, useRef, useState } from "react";
import { ChevronDownIcon } from "@/components/ui/icons";
import type { ProductKind } from "@/types/api";
import type { Match } from "./deviceSearch";
import ModelMoment from "./ModelMoment";
import { placeOf, stepName } from "./parade";
import { RESULTS_TITLE } from "./ResultList";
import { pagesOf } from "./results";

// Le doigt a assez glissé, et plus sur le côté que vers le haut ou le bas : on passe au modèle suivant.
const SWIPE = 40;

// Les résultats un modèle à la fois (24/12, idée de Mehdi), dans l'ordre du tri : le prix qui les range est écrit sous leur nom. Le
// doigt et deux boutons passent d'un modèle à l'autre ; une autre série se choisit dans les filtres (25/12, demande de Mehdi). Le bloc
// reste fixe : un modèle s'efface et le suivant apparaît à la même place (24/12, demande de Mehdi : tout ce qui traversait l'écran
// donnait le tournis).
export default function ModelParade({
  title,
  kind,
  models,
  all,
  page: wanted,
  seriesName,
  onPage,
  children,
}: {
  // Dit aux lecteurs d'écran.
  title: string;
  kind: ProductKind;
  // Les modèles où mènent les boutons : ceux de la série choisie dans les filtres, sinon tous.
  models: Match[];
  // Tous : celui qu'on quitte peut être d'une autre série.
  all: Match[];
  page: number;
  seriesName: (device: Match) => string | undefined;
  onPage: (page: number) => void;
  // Sa carte, neuf et occasion.
  children: (device: Match) => ReactNode;
}) {
  const { page } = pagesOf(models.length, wanted, 1);
  const here = models[page - 1];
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

  const forget = () => {
    touch.current = null;
  };

  // Sur téléphone, le bloc remplit la place entre l'en-tête et le menu du bas : le bouton amène son haut juste sous l'en-tête.
  const stage = useRef<HTMLDivElement>(null);
  function step(to: number) {
    onPage(to);
    stage.current?.scrollIntoView({ block: matchMedia("(max-width: 767px)").matches ? "start" : "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }

  // Le nom du voisin est à côté de sa flèche (25/12, idée de Mehdi) : seule, elle ne disait pas qu'elle menait à un autre modèle. Au
  // bout de la liste, il le dit en gris : la barre ne change ni de place ni de largeur (demande de Mehdi, qui ne veut pas de boucle).
  const modelButton = (to: number, side: "before" | "after", label: string, end: string) => {
    const model = models[to - 1];
    const name = model ? stepName(model, here) : end;
    return (
      <button type="button" className="model-step" data-side={side} disabled={!model} aria-label={model ? `Modèle ${label.toLowerCase()} : ${model.name}` : end} onClick={() => step(to)}>
        <span className="model-step-arrow">
          <ChevronDownIcon size={18} className={side === "before" ? "rotate-90" : "-rotate-90"} />
        </span>
        <span className="model-step-text" style={{ "--chars": name.length } as CSSProperties}>
          {model ? <small>{label}</small> : null}
          <b>{name}</b>
        </span>
      </button>
    );
  };

  return (
    <section aria-labelledby={RESULTS_TITLE} className="shop-results parade" data-steps={models.length > 1 ? "" : undefined}>
      <h2 id={RESULTS_TITLE} aria-live="polite" className="sr-only">
        {title}
      </h2>
      <div ref={stage} className="parade-stage">
        <div className="parade-frame neon-deco">
          <ul
            className="parade-models"
            onPointerDown={({ pointerType, clientX: x, clientY: y }) => {
              touch.current = pointerType === "mouse" ? null : { x, y };
            }}
            onPointerMove={follow}
            // Levé sans avoir glissé : le geste suivant, sur la photo d'une couleur, ne repart pas de là.
            onPointerUp={forget}
            onPointerCancel={forget}
          >
            {ready.map((device) => (
              <li key={device.slug} data-state={stateOf(device)} inert={device.slug !== here.slug} onAnimationEnd={({ animationName }) => animationName === "moment-in" && setSettled(device.slug)}>
                <ModelMoment device={device} kind={kind} series={seriesName(device)} rank={placeOf(models, device.slug)} count={models.length}>
                  {children(device)}
                </ModelMoment>
              </li>
            ))}
          </ul>
        </div>
        {models.length > 1 ? (
          <div role="group" aria-label="Changer de modèle" className="parade-steps">
            {modelButton(page - 1, "before", "Précédent", "Début de la liste")}
            {modelButton(page + 1, "after", "Suivant", "Fin de la liste")}
          </div>
        ) : null}
      </div>
    </section>
  );
}
