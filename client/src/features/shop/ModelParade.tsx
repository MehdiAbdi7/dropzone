"use client";

import { type ReactNode, useState } from "react";
import { ChevronDownIcon } from "@/components/ui/icons";
import type { Match } from "./deviceSearch";
import ModelMoment from "./ModelMoment";
import { seriesAround } from "./parade";
import ProductSlides from "./ProductSlides";
import { backToResults, RESULTS_TITLE } from "./ResultList";
import { pagesOf } from "./results";

// Les résultats un modèle à la fois (24/12, idée de Mehdi), dans l'ordre de `paradeOf` (parade.ts). Les flèches et le doigt passent
// d'un modèle à l'autre ; les deux boutons du bas, d'une série à l'autre. Le bloc ne bouge pas : c'est ce qu'il y a dedans qui glisse.
export default function ModelParade({
  title,
  models,
  all,
  page: wanted,
  seriesName,
  onPage,
  onSeries,
  onOpen,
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
  onOpen: (href: string) => void;
  // Sa carte, neuf et occasion.
  children: (device: Match) => ReactNode;
}) {
  const { page } = pagesOf(models.length, wanted, 1);
  const here = models[page - 1];
  const { before, after } = seriesAround(all, here);
  // Une autre série n'arrive pas en glissant : sa photo sort de l'eau, à la place de celle qu'on quitte. `now` : on y est encore.
  const [dive, setDive] = useState<{ to: string; from: string | null; now: boolean } | null>(null);

  function turn(to: number) {
    setDive((last) => last && { ...last, now: false });
    onPage(to);
  }
  // De chaque côté du bloc (24/12, demande de Mehdi : plus de pagination ici). Une flèche n'est là que s'il y a un modèle de son côté.
  const arrow = (to: number, side: "before" | "after", label: string) =>
    models[to - 1] ? (
      <button type="button" className="parade-arrow" data-side={side} aria-label={label} onClick={() => turn(to)}>
        <ChevronDownIcon size={20} className={side === "before" ? "rotate-90" : "-rotate-90"} />
      </button>
    ) : null;
  function openSeries(first: Match) {
    setDive({ to: first.slug, from: here.image, now: true });
    onSeries(first);
    backToResults();
  }
  // Toujours les deux, grisé quand il n'y a rien de ce côté : aucun des deux ne vient se mettre sous le doigt à la place de l'autre.
  const seriesButton = (first: Match | null, side: "before" | "after", label: string) => (
    <button type="button" className="btn series-step" data-side={side} disabled={!first} onClick={() => first && openSeries(first)}>
      <ChevronDownIcon size={18} className={side === "before" ? "rotate-180" : ""} />
      <span>{label}</span>
      {first ? <b>{seriesName(first) ?? "Autres"}</b> : null}
    </button>
  );

  return (
    <section aria-labelledby={RESULTS_TITLE} className="shop-results parade">
      <h2 id={RESULTS_TITLE} aria-live="polite" className="sr-only">
        {title}
      </h2>
      <div className="parade-stage">
        {arrow(page - 1, "before", "Modèle précédent")}
        {arrow(page + 1, "after", "Modèle suivant")}
        <div className="parade-frame neon-deco">
          <ProductSlides key={models.map(({ slug }) => slug).join()} items={models} page={page} size={1} still={dive?.now && dive.to === here.slug} onPage={turn}>
            {(device) => {
              const { own } = seriesAround(all, device);
              return (
                <ModelMoment device={device} series={seriesName(device)} rank={own.indexOf(device) + 1} count={own.length} after={dive?.to === device.slug ? dive.from : null} onOpen={onOpen}>
                  {children(device)}
                </ModelMoment>
              );
            }}
          </ProductSlides>
        </div>
        {before || after ? (
          <div className="parade-series">
            {seriesButton(before, "before", "Série précédente")}
            {seriesButton(after, "after", "Série suivante")}
          </div>
        ) : null}
      </div>
    </section>
  );
}
