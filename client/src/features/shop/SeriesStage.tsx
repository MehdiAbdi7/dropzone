"use client";

import Link from "next/link";
import { type CSSProperties, type ReactNode, useRef, useState } from "react";
import { PhoneIcon } from "@/components/ui/icons";
import { seriesLayout } from "./seriesLayout";
import { sharpestCover } from "./ripple";
import SeriesRipple from "./SeriesRipple";
import { phoneChips } from "./stageChips";

// Au-delà, les pastilles sont comptées (« + 6 ») : un ThinkPad a 18 modèles.
const SHOWN_CHIPS = 5;
const THUMB_SIZES = "(min-width: 1024px) 240px, (min-width: 768px) 260px, 60vw";
const SCENE_SIZES = "(min-width: 1024px) 1040px, 100vw";

// Ce que la vitrine montre : une série d'appareils, ou un type d'accessoires.
export type StageItem = {
  slug: string;
  name: string;
  soldOut: boolean;
  chips: string[];
  // L'image, qui remplit son parent. `hasCover` : une vraie affiche, une seule image que l'eau peut déformer.
  cover: (sizes: string, priority?: boolean) => ReactNode;
  hasCover: boolean;
};

// Le bas de la grande affiche : le nom, les pastilles et le bouton.
function Caption({ item }: { item: StageItem }) {
  const extra = item.chips.length - SHOWN_CHIPS;
  const phone = phoneChips(item.name, item.chips);
  return (
    <div className="stage-caption">
      <div className="stage-names min-w-0 flex-1 space-y-1 md:space-y-2.5">
        {/* Les affiches de PC et de tablettes ne portent pas le nom de la série. */}
        <h2 className="truncate text-xl leading-tight font-extrabold md:text-3xl xl:text-4xl">{item.name}</h2>
        <ul className="flex min-w-0 flex-wrap gap-1.5 max-md:hidden">
          {[
            ...item.chips.slice(0, SHOWN_CHIPS),
            ...(extra > 0 ? [`+ ${extra}`] : []),
          ].map((chip) => (
            <li
              key={chip}
              className="rounded-full border border-white/20 bg-black/70 px-3 py-1 text-sm font-semibold"
            >
              {chip}
            </li>
          ))}
        </ul>
        {/* Sur téléphone : la même chose sur une seule ligne, à la taille qui la fait tenir (stageChips.ts). */}
        <ul className="stage-chips md:hidden" style={{ "--line": phone.width } as CSSProperties}>
          {phone.chips.map((chip) => (
            <li key={chip}>{chip}</li>
          ))}
        </ul>
      </div>
      {item.soldOut ? (
        <span className="shrink-0 rounded-full bg-[#d61f45] px-3 py-1 text-xs font-bold md:px-4 md:py-2 md:text-sm">
          Épuisé
        </span>
      ) : (
        <span className="btn btn-primary btn-calm shrink-0 max-md:min-h-0 max-md:px-2 max-md:py-1.5 max-md:text-[0.625rem]">
          Découvrir
        </span>
      )}
    </div>
  );
}

// La vitrine des séries (23/12, demande de Mehdi : mieux qu'une grille, et tout à l'écran dès l'arrivée). La grande affiche
// ouvre la série, et sa couleur éclaire le conteneur ; à côté (ordinateur) ou dessous (téléphone, tablette), toutes les
// séries en mini-affiches : toucher l'une d'elles change la grande en elle, comme dans l'eau ; toucher celle déjà en grand
// ouvre la série, comme « Découvrir ». Les tailles sont dans
// series-stage.css. Donner une `key` par marque, pour repartir de la première.
export default function SeriesStage({
  label,
  series,
  ...open
}: {
  label: string;
  series: StageItem[];
  // Ouvrir la série : une page de la boutique (`hrefOf`), ou, au comptoir, l'étape suivante de la fenêtre (`onSelect`).
} & ({ hrefOf: (slug: string) => string; onSelect?: never } | { onSelect: (slug: string) => void; hrefOf?: never })) {
  const [picked, setPicked] = useState<string | null>(null);
  // Les images déjà demandées restent en place : y revenir ne montre jamais de scène vide.
  const [seen, setSeen] = useState<string[]>([]);
  // La série d'avant : sa lumière s'éteint pendant que la nouvelle s'allume.
  const [previous, setPrevious] = useState<string | null>(null);
  // L'affiche en train de se changer en la nouvelle ; `null` : aucune.
  const [leaving, setLeaving] = useState<{ image: HTMLImageElement; id: number } | null>(null);

  // La grande affiche : un lien ou un bouton (ni l'un ni l'autre si elle est épuisée).
  const big = useRef<HTMLElement>(null);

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

  // Au passage de la souris, la grande image se charge : elle est prête quand l'onde part.
  function preload(slug: string) {
    if (!seen.includes(slug)) setSeen([...seen, slug]);
  }

  // Animations réduites : simple fondu, sans onde.
  function show(one: StageItem, thumb: HTMLElement) {
    if (!active) return;
    // Déjà en grand : on clique le vrai lien, pour garder la transition de page (ShopPageTransition n'écoute que les liens).
    if (one === active) {
      big.current?.click();
      return;
    }
    setPicked(one.slug);
    setPrevious(active.slug);
    setSeen((before) => [...new Set([...before, active.slug, one.slug])]);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const screen = thumb.closest(".series-stage")?.querySelector(".stage-screen");
    // Sur un petit écran déjà défilé, la grande affiche peut être cachée sous les filtres : elle revient.
    screen?.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
    const image = sharpestCover(screen);
    setLeaving(calm || !image || !active.hasCover ? null : { image, id: (leaving?.id ?? 0) + 1 });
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
            {one.cover(THUMB_SIZES)}
            {one.cover(SCENE_SIZES, one === active && !picked)}
          </div>
        ) : null,
      )}
      <Caption item={active} />
      {/* Une nouvelle `key` relance l'onde à chaque clic. */}
      {leaving ? <SeriesRipple key={leaving.id} image={leaving.image} morph={active.hasCover} onDone={() => setLeaving(null)} /> : null}
    </>
  );

  return (
    <section
      aria-label={label}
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
                {one.cover("64px")}
              </div>
            ) : null,
          )}
        </div>

        {active.soldOut ? (
          <div className="stage-screen">{scene}</div>
        ) : open.onSelect ? (
          <button
            ref={(node) => {
              big.current = node;
            }}
            type="button"
            onClick={() => open.onSelect(active.slug)}
            aria-label={`Découvrir : ${active.name}`}
            className="stage-screen"
          >
            {scene}
          </button>
        ) : (
          <Link
            ref={(node) => {
              big.current = node;
            }}
            href={open.hrefOf(active.slug)}
            aria-label={`Découvrir : ${active.name}`}
            className="stage-screen"
          >
            {scene}
          </Link>
        )}

        {/* Une seule série : pas de mini-affiche, mais sur téléphone et tablette la case d'aide remplit le conteneur. */}
        <ul className={`stage-thumbs ${alone ? "lg:hidden" : ""}`}>
            {(alone ? [] : series).map((one) => (
              <li key={one.slug}>
                <button
                  type="button"
                  className="stage-thumb"
                  data-on={one === active || undefined}
                  data-sold-out={one.soldOut || undefined}
                  aria-pressed={one === active}
                  aria-label={one === active && !one.soldOut ? `Découvrir : ${one.name}` : undefined}
                  onPointerEnter={() => preload(one.slug)}
                  onClick={(event) => show(one, event.currentTarget)}
                >
                  <span className="stage-poster">
                    {one.cover(THUMB_SIZES)}
                  </span>
                  <span className="stage-label">{one.name}</span>
                  {one.soldOut ? (
                    <span className="stage-sold">Épuisé</span>
                  ) : null}
                </button>
              </li>
            ))}
            {/* La case d'aide mène à la page de la boutique : pas au comptoir. */}
            {!open.onSelect && small.left + tablet.left + desktop.left > 0 ? (
              <li
                className={`stage-rest ${small.left ? "" : "max-md:hidden"} ${tablet.left ? "" : "md:max-lg:hidden"} ${desktop.left ? "" : "lg:hidden"}`}
              >
                {/* Vers la section « Vous hésitez encore ? », plus bas dans la page. */}
                <a href="#choice-help" className="stage-help" data-wide={series.length <= 2 || undefined}>
                  <PhoneIcon size={18} className="text-blue-ink" />
                  Besoin d&apos;aide ?
                  {series.length <= 2 ? <span className="font-normal text-ink-muted lg:hidden">On vous aide à choisir le bon modèle.</span> : null}
                </a>
              </li>
            ) : null}
        </ul>
      </div>
    </section>
  );
}
