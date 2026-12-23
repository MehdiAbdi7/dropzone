"use client";

import Link from "next/link";
import { type CSSProperties, useState } from "react";
import { PhoneIcon } from "@/components/ui/icons";
import type { Palette } from "@/config/colors";
import type { SeriesSummary } from "@/types/api";
import { telHref } from "@/lib/phone";
import SeriesCover from "./SeriesCover";
import { seriesLayout } from "./seriesLayout";
import SeriesTear from "./SeriesTear";

// Au-delà, les modèles sont comptés (« + 6 ») : un ThinkPad en a 18.
const SHOWN_MODELS = 5;
const THUMB_SIZES = "(min-width: 1024px) 240px, (min-width: 768px) 190px, 33vw";
const SCENE_SIZES = "(min-width: 1024px) 1040px, 100vw";

// Le bas de la grande affiche : le nom de la série, ses modèles et le bouton.
function Caption({ series }: { series: SeriesSummary }) {
  const extra = series.models.length - SHOWN_MODELS;
  return (
    <div className="stage-caption">
      <div className="min-w-0 space-y-0.5 md:space-y-2.5">
        {/* Les affiches de PC et de tablettes ne portent pas le nom de la série. */}
        <h2 className="truncate text-xl leading-tight font-extrabold md:text-3xl xl:text-4xl">{series.name}</h2>
        {/* Sur téléphone, l'affiche est trop petite pour les noms : le nombre suffit. */}
        <span className="text-xs font-semibold md:hidden">
          {series.models.length} modèle{series.models.length > 1 ? "s" : ""}
        </span>
        <ul className="flex min-w-0 flex-wrap gap-1.5 max-md:hidden">
          {[
            ...series.models.slice(0, SHOWN_MODELS),
            ...(extra > 0 ? [`+ ${extra}`] : []),
          ].map((model) => (
            <li
              key={model}
              className="rounded-full border border-white/20 bg-black/70 px-3 py-1 text-sm font-semibold"
            >
              {model}
            </li>
          ))}
        </ul>
      </div>
      {series.soldOut ? (
        <span className="shrink-0 rounded-full bg-[#d61f45] px-3 py-1 text-xs font-bold md:px-4 md:py-2 md:text-sm">
          Épuisé
        </span>
      ) : (
        <span className="btn btn-primary btn-calm shrink-0 max-md:min-h-0 max-md:px-3 max-md:py-1.5 max-md:text-xs">
          Découvrir
        </span>
      )}
    </div>
  );
}

// La vitrine des séries (23/12, demande de Mehdi : mieux qu'une grille, et tout à l'écran dès l'arrivée). La grande affiche
// ouvre la série, et sa couleur éclaire le conteneur ; à côté (ordinateur) ou dessous (téléphone, tablette), toutes les
// séries en mini-affiches : toucher l'une d'elles déchire la grande et la révèle derrière. Les tailles sont dans
// series-stage.css. Donner une `key` par marque, pour repartir de la première. `phone` : le numéro du rayon.
export default function SeriesStage({
  series,
  hrefOf,
  palette,
  phone,
}: {
  series: SeriesSummary[];
  hrefOf: (slug: string) => string;
  palette: Palette;
  phone: string;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  // Les images déjà demandées restent en place : y revenir ne montre jamais de scène vide.
  const [seen, setSeen] = useState<string[]>([]);
  // La série d'avant : sa lumière s'éteint pendant que la nouvelle s'allume.
  const [previous, setPrevious] = useState<string | null>(null);
  // L'affiche en train d'être déchirée ; `null` : aucune.
  const [torn, setTorn] = useState<{ image: HTMLImageElement; id: number } | null>(null);

  // Un filtre peut retirer la série choisie : retour à la première encore en vente.
  const active =
    series.find((one) => one.slug === picked) ??
    series.find((one) => !one.soldOut) ??
    series[0];
  if (!active) return null;
  const at = series.indexOf(active);
  const alone = series.length === 1;
  const { phone: small, tablet, desktop } = seriesLayout(series.length);
  const sizes = {
    "--cols-phone": small.cols,
    "--cols-tablet": tablet.cols,
    "--cols": desktop.cols,
    "--rows": desktop.rows,
    "--left-phone": small.left,
    "--left-tablet": tablet.left,
  } as CSSProperties;
  // La série affichée, ses voisines de gauche, de droite, du dessus et du dessous (chargées d'avance), et celles déjà vues.
  const isLoaded = (slug: string, index: number) =>
    Math.abs(index - at) <= 2 || seen.includes(slug);

  // Au passage de la souris, la grande image se charge : elle est prête, derrière, quand l'affiche se déchire.
  function preload(slug: string) {
    if (!seen.includes(slug)) setSeen([...seen, slug]);
  }

  // Animations réduites : simple fondu, sans déchirure.
  function show(one: SeriesSummary, thumb: HTMLElement) {
    if (!active || one === active) return;
    setPicked(one.slug);
    setPrevious(active.slug);
    setSeen((before) => [...new Set([...before, active.slug, one.slug])]);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const screen = thumb.closest(".series-stage")?.querySelector(".stage-screen");
    // Sur un petit écran déjà défilé, la grande affiche peut être cachée sous les filtres : elle revient.
    screen?.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
    // L'affiche à déchirer : la plus nette des images déjà chargées de la scène (la grande est écrite après la petite).
    const image = [...(screen?.querySelectorAll<HTMLImageElement>(".stage-cover[data-on] img") ?? [])].filter((img) => img.complete && img.naturalWidth > 0).at(-1);
    setTorn(calm || !image || !active.coverUrl ? null : { image, id: (torn?.id ?? 0) + 1 });
  }

  const scene = (
    <>
      {series.map((one, index) =>
        isLoaded(one.slug, index) ? (
          <div
            key={one.slug}
            className="stage-cover"
            data-on={one === active || undefined}
          >
            {/* La mini-affiche, déjà chargée, dessous : jamais de scène noire pendant que la grande arrive. */}
            <SeriesCover series={one} palette={palette} sizes={THUMB_SIZES} />
            <SeriesCover
              series={one}
              palette={palette}
              sizes={SCENE_SIZES}
              priority={one === active && !picked}
            />
          </div>
        ) : null,
      )}
      <Caption series={active} />
      {/* Une nouvelle `key` relance la déchirure à chaque clic. */}
      {torn ? <SeriesTear key={torn.id} image={torn.image} onDone={() => setTorn(null)} /> : null}
    </>
  );

  return (
    <section
      aria-label="Séries"
      className="series-stage"
      data-alone={alone || undefined}
      style={sizes}
    >
      <div className="stage-panel">
        {/* La lumière du conteneur : les mêmes images en tout petit (64 px), étirées et floutées. */}
        <div aria-hidden="true" className="stage-light">
          {series.map((one) =>
            one === active || one.slug === previous ? (
              <div
                key={one.slug}
                className="stage-glow"
                data-on={one === active || undefined}
              >
                <SeriesCover series={one} palette={palette} sizes="64px" />
              </div>
            ) : null,
          )}
        </div>

        {active.soldOut ? (
          <div className="stage-screen">{scene}</div>
        ) : (
          <Link
            href={hrefOf(active.slug)}
            aria-label={`Découvrir : ${active.name}`}
            className="stage-screen"
          >
            {scene}
          </Link>
        )}

        {alone ? null : (
          <ul className="stage-thumbs">
            {series.map((one) => (
              <li key={one.slug}>
                <button
                  type="button"
                  className="stage-thumb"
                  data-on={one === active || undefined}
                  data-sold-out={one.soldOut || undefined}
                  aria-pressed={one === active}
                  onPointerEnter={() => preload(one.slug)}
                  onClick={(event) => show(one, event.currentTarget)}
                >
                  <span className="stage-poster">
                    <SeriesCover
                      series={one}
                      palette={palette}
                      sizes={THUMB_SIZES}
                    />
                  </span>
                  <span className="stage-label">{one.name}</span>
                  {one.soldOut ? (
                    <span className="stage-sold">Épuisé</span>
                  ) : null}
                </button>
              </li>
            ))}
            {small.left + tablet.left + desktop.left > 0 ? (
              <li
                className={`stage-rest ${small.left ? "" : "max-md:hidden"} ${tablet.left ? "" : "md:max-lg:hidden"} ${desktop.left ? "" : "lg:hidden"}`}
              >
                {/* Téléphone et tablette : on appelle. Ordinateur : la section « Vous hésitez encore ? », plus bas. */}
                <a href={telHref(phone)} className="stage-help lg:hidden">
                  <PhoneIcon size={18} className="text-blue-ink" />
                  Besoin d&apos;aide ?
                </a>
                <a href="#choice-help" className="stage-help max-lg:hidden">
                  <PhoneIcon size={18} className="text-blue-ink" />
                  Besoin d&apos;aide ?
                </a>
              </li>
            ) : null}
          </ul>
        )}
      </div>
    </section>
  );
}
