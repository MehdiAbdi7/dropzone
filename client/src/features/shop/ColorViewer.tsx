"use client";

import Image from "next/image";
import { type CSSProperties, type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { CONDITION_LABELS } from "@/config/catalog";
import { type Palette, swatchOf } from "@/config/colors";
import type { ProductDetail } from "@/types/api";
import {
  alternatives,
  availabilityLines,
  isAvailable,
  requestedVariant,
  startCondition,
  startView,
  unitsInStock,
  type ViewerParams,
  viewerColors,
  viewerSearch,
  withVariant,
  wrapIndex,
} from "./colorViewerRules";
import { kindIcon } from "./colors";
import type { JourneyCondition } from "./journey";
import { uniformPhoto } from "./photos";
import { colorVariants } from "./variantChoice";
import { useSwipe } from "./useSwipe";
import { shownMedia } from "./variantMediaRules";
import VariantMediaStrip from "./VariantMediaStrip";
import { BudgetBar } from "./BudgetNote";
import { budgetLabel, inBudget, priceOutOfBudget } from "./budget";
import { useBudget } from "./useBudget";
import ViewerOffers from "./ViewerOffers";

// La visionneuse de couleurs (25/11, demande de Mehdi) : l'étape Couleur n'est pas qu'une étape d'achat,
// c'est une référence. Un grand téléphone qui change de couleur en fondu, le nom de la couleur toujours
// visible, des pastilles, et dessous la disponibilité : une information, jamais un blocage. Toutes les
// couleurs du modèle sont montrées ; une couleur indisponible est seulement un peu assombrie.
// Le choix Neuf scellé / Occasion est en haut de la visionneuse (29/11, demande de Mehdi : plus d'étape à part) :
// au clic, les couleurs assombries et la disponibilité suivent l'état choisi.
// La logique (couleurs, texte, indices) est dans colorViewerRules.ts ; ici, le geste et le fondu.
// Deux modes à droite du téléphone (25/11, demande de Mehdi) : « couleurs » (nom, pastilles, disponibilité) et
// « offres » (le choix d'achat de la couleur, voir ViewerOffers). Le téléphone ne bouge pas de l'un à l'autre.

// `index` : la couleur que porte la couche, pour assombrir la photo selon l'état choisi (qui change sans refaire le fondu).
type Layer = { src: string; alt: string; index: number };

export default function ColorViewer({
  product,
  palette,
  params,
  onOffersChange,
}: {
  product: ProductDetail;
  palette: Palette;
  params: ViewerParams;
  // Prévenu quand les offres s'ouvrent ou se ferment (et au départ) : la page cache alors son tableau de caractéristiques, déjà
  // fondu dans la carte de l'appareil (ColorsExplorer).
  onOffersChange?: (offers: JourneyCondition | null, color: string | null) => void;
}) {
  const colors = useMemo(() => viewerColors(product), [product]);
  const budget = useBudget();
  // Neuf scellé ou Occasion : celui de l'adresse, sinon le premier qui a du stock.
  const [condition, setCondition] = useState<JourneyCondition>(() => startCondition(colors, params));
  const photoOf = (index: number) => {
    const photo = colors[index]?.photoUrl;
    return photo ? uniformPhoto(photo, "color") : kindIcon(product.category.kind);
  };
  const layerOf = (index: number): Layer => ({
    src: photoOf(index),
    alt: `${product.name}, ${colors[index]?.name ?? ""}`,
    index,
  });
  // Une couleur indisponible dans l'état choisi est assombrie ; une icône de secours (couleur sans photo) ne l'est pas.
  const isDim = (layer: Layer) => {
    const one = colors[layer.index];
    return Boolean(one?.photoUrl) && !isAvailable(one, condition);
  };

  // Où l'on démarre : une couleur à regarder, ou les offres d'une couleur si l'adresse le demande.
  const [start] = useState(() => startView(product, colors, condition, params));
  const [index, setIndex] = useState(start.index);
  // L'état dont on voit les offres ; null = le mode couleurs.
  const [offers, setOffers] = useState<JourneyCondition | null>(start.offers);
  useEffect(() => {
    onOffersChange?.(offers, offers === null ? null : (colors[index]?.name ?? null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offers, index]);
  // La variante dont les photos et la vidéo sont montrées sous le téléphone (26/11) : celle choisie dans les offres, ou
  // celle d'un lien de story (`?variante=`). Aucune au mode couleurs : les médias suivent la variante, jamais la couleur.
  const [shownReference, setShownReference] = useState<string | null>(() => requestedVariant(product, colors, condition, params));
  // La variante choisie dans la liste de l'écran de la couleur (null : la première). Un choix d'une autre couleur est ignoré.
  const [direction, setDirection] = useState<1 | -1>(1);
  // Deux couches pour le fondu : la nouvelle photo se charge dans la couche cachée, puis passe devant.
  const [layers, setLayers] = useState<[Layer, Layer]>(() => [layerOf(start.index), layerOf(0)]);
  const [front, setFront] = useState<0 | 1>(0);
  const [waiting, setWaiting] = useState<0 | 1 | null>(null);
  const frontRef = useRef<0 | 1>(0);
  // La photo que porte chaque couche, et le numéro du dernier changement demandé (un passage devant
  // programmé pour un changement dépassé par un clic plus récent est annulé).
  const srcs = useRef<[string, string]>([layers[0].src, layers[1].src]);
  const change = useRef(0);
  // Le changement en attente de chargement : un chargement périmé (clics rapides) est ignoré.
  const pending = useRef<{ layer: 0 | 1; src: string } | null>(null);
  const dotRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const layerRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Précharger toutes les photos : le premier fondu ne doit pas attendre une image.
  useEffect(() => {
    colors.forEach((_, i) => {
      const image = new window.Image();
      image.src = photoOf(i);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colors]);

  // La photo demandée passe devant, l'ancienne s'efface.
  function flip(layer: 0 | 1) {
    // Lire la géométrie de la couche force le navigateur à calculer son style de départ (`data-wait`, le
    // décalage du côté du geste) avant qu'elle ne passe devant : sans cela, en production, une photo déjà
    // en cache pouvait partir de la position de sortie et arriver du mauvais côté.
    layerRefs.current[layer]?.getBoundingClientRect();
    pending.current = null;
    frontRef.current = layer;
    setFront(layer);
    setWaiting(null);
  }

  function show(next: number, dir: 1 | -1) {
    const target = wrapIndex(colors.length, next, 0);
    const layer = (1 - frontRef.current) as 0 | 1;
    const incoming = layerOf(target);
    const mine = ++change.current;
    // La couche cachée a déjà cette photo (retour à la couleur d'avant) : le navigateur ne lance alors
    // aucun nouveau chargement, donc aucun événement `onLoad` à attendre. Elle passe devant d'elle-même,
    // après un court délai, pour que son décalage de départ (`data-wait`) soit posé avant le fondu. Un
    // délai et non `requestAnimationFrame` : celui-ci s'arrête quand la page n'est pas au premier plan.
    const alreadyThere = srcs.current[layer] === incoming.src && pending.current?.layer !== layer;
    srcs.current[layer] = incoming.src;
    pending.current = alreadyThere ? null : { layer, src: new URL(incoming.src, window.location.href).href };
    setDirection(dir);
    setIndex(target);
    setWaiting(layer);
    setLayers((prev) => (layer === 0 ? [incoming, prev[1]] : [prev[0], incoming]));
    if (alreadyThere) {
      window.setTimeout(() => {
        if (change.current === mine) flip(layer);
      }, 40);
    }
    // La couleur affichée est dans l'adresse (lien à partager, « précédent »), sans empiler d'historique.
    writeAddress(colors[target].name, false);
  }

  // L'adresse suit l'affichage (état, couleur regardée, ou offres ouvertes), sans empiler d'historique.
  function writeAddress(name: string, offersOpen: boolean, shownCondition: JourneyCondition = condition) {
    const url = new URL(window.location.href);
    url.search = viewerSearch(url.search.slice(1), name, offersOpen, shownCondition);
    window.history.replaceState(null, "", url);
  }

  // La variante choisie (Occasion 2…) est dans l'adresse : copier le lien ramène sur ce même appareil.
  function writeVariant(reference: string) {
    const url = new URL(window.location.href);
    url.search = withVariant(url.search.slice(1), reference);
    window.history.replaceState(null, "", url);
  }

  // Le choix rapide Neuf / Occasion : les offres ouvertes se referment (elles étaient celles de l'autre état), le choix
  // de variante repart de zéro, la couleur regardée reste.
  function chooseCondition(next: JourneyCondition) {
    if (next === condition) {
      return;
    }
    setCondition(next);
    setShownReference(null);
    setOffers(null);
    writeAddress(colors[index].name, false, next);
  }

  function openOffers(one: JourneyCondition) {
    // Les offres s'ouvrent sur la variante la moins chère de cet état : le choix entre les variantes (Occasion 1, 2…) se fait
    // dans les offres, une fois la couleur choisie (29/11, remarque de Mehdi), plus sur l'écran des couleurs.
    const list = colorVariants(product, colors[index].name, one);
    const first = list.find((variant) => budget && inBudget(variant.price, budget)) ?? list[0];
    setShownReference(first ? first.reference : null);
    setOffers(one);
    writeAddress(colors[index].name, true);
  }

  // Retour aux couleurs : le focus va sur la pastille de la couleur, le bouton qu'on vient de cliquer disparaît.
  function closeOffers() {
    setShownReference(null);
    setOffers(null);
    writeAddress(colors[index].name, false);
    window.setTimeout(() => dotRefs.current[index]?.focus(), 0);
  }

  function go(delta: number) {
    // En mode offres le téléphone est figé : changer de couleur passe par « Changer de couleur ».
    if (offers === null && colors.length > 1) {
      show(wrapIndex(colors.length, index, delta), delta > 0 ? 1 : -1);
    }
  }

  function pick(target: number) {
    if (target !== index) {
      show(target, target > index ? 1 : -1);
    }
  }

  // La photo demandée est arrivée : un chargement périmé (clics rapides) est ignoré.
  function loaded(layer: 0 | 1, element: HTMLImageElement) {
    const wanted = pending.current;
    if (wanted && wanted.layer === layer && element.src === wanted.src) {
      flip(layer);
    }
  }

  function onFrameKey(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "ArrowLeft") go(-1);
    if (event.key === "ArrowRight") go(1);
  }

  function onDotsKey(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const next = wrapIndex(colors.length, index, event.key === "ArrowRight" ? 1 : -1);
    pick(next);
    dotRefs.current[next]?.focus();
  }

  const startSwipe = useSwipe(go);

  if (colors.length === 0) {
    return null;
  }

  const color = colors[index];
  const swatch = (name: string) => swatchOf(name, palette) ?? "#888888";
  const lines = availabilityLines(product.slug, color, condition);
  const others = alternatives(colors, condition, index);
  const unavailable = !isAvailable(color, condition);
  // Une couleur dont aucun appareil en stock ne rentre dans le budget est grisée, pas cachée.
  const stockPrices = product.variants.filter((variant) => variant.stock > 0).map((variant) => variant.price);
  const conditionOut = (one: JourneyCondition) =>
    priceOutOfBudget(product.variants.filter((variant) => variant.condition === one && variant.stock > 0).map((variant) => variant.price), budget);
  const outOfBudget = (name: string) => priceOutOfBudget(colorVariants(product, name, condition).filter((variant) => variant.stock > 0).map((variant) => variant.price), budget);
  // Les photos et la story sous le téléphone (06/12, remarque de Mehdi : une photo ajoutée n'apparaissait qu'après « Voir les
  // offres ») : dans les offres, celles de la variante choisie (`shownReference`) ; sur l'écran des couleurs, celles de la variante
  // sur laquelle « Voir les offres » s'ouvrirait (la moins chère de la couleur dans l'état choisi), pour que rien ne change
  // en cliquant.
  const mediaReference = offers !== null ? shownReference : (colorVariants(product, color.name, condition)[0]?.reference ?? null);

  return (
    <section
      className="viewer neon-deco"
      aria-label={`Couleurs du ${product.name}`}
      style={{ "--viewer-dir": direction } as CSSProperties}
    >
      <p className="text-gradient viewer-brand">DropZone</p>
      <h1 className="poster-title viewer-title">{product.name}</h1>
      <p className="viewer-sub">TOUTES LES COULEURS · {colors.length}</p>
      <div className="viewer-switch" role="radiogroup" aria-label="Neuf scellé ou occasion">
        {(["new", "refurbished"] as const).map((one) => (
          <button
            key={one}
            type="button"
            role="radio"
            aria-checked={condition === one}
            className={`viewer-switch-btn ${conditionOut(one) ? "out-of-budget" : ""}`}
            data-empty={unitsInStock(product.variants, one) > 0 ? undefined : ""}
            onClick={() => chooseCondition(one)}
          >
            {CONDITION_LABELS[one]} · {unitsInStock(product.variants, one)}
          </button>
        ))}
      </div>

      <BudgetBar prices={stockPrices} />

      <div className="viewer-cols">
        {/* La photo et ses médias : un conteneur à décor sur grand écran (05/12), rien de plus sur téléphone. */}
        <div className="viewer-left neon-deco">
          <div
            className="viewer-frame"
            tabIndex={0}
            role="group"
            aria-roledescription="carrousel"
            aria-label="Photo du téléphone, flèches gauche et droite pour changer de couleur"
            onKeyDown={onFrameKey}
            onPointerDown={startSwipe}
          >
            <div className="viewer-glow" style={{ "--glow-c": swatch(color.name) } as CSSProperties} data-dim={unavailable ? "" : undefined} />
            {([0, 1] as const).map((layer) => (
              <div
                key={layer}
                ref={(element) => {
                  layerRefs.current[layer] = element;
                }}
                className="viewer-layer"
                data-front={front === layer ? "" : undefined}
                data-wait={waiting === layer ? "" : undefined}
                data-dim={isDim(layers[layer]) ? "" : undefined}
                aria-hidden={front === layer ? undefined : true}
              >
                {/* `key` = l'adresse de la photo : chaque photo a son propre élément. `next/image` ignore un
                    `load` quand l'élément retrouve l'adresse qu'il avait déjà chargée (revenir à la couleur
                    d'avant pendant un chargement) : la photo ne passait jamais devant, le nom changeait mais
                    pas le téléphone. Un élément neuf appelle toujours `onLoad`, même depuis le cache. */}
                <Image
                  key={layers[layer].src}
                  src={layers[layer].src}
                  alt={front === layer ? layers[layer].alt : ""}
                  fill
                  unoptimized
                  loading="eager"
                  draggable={false}
                  sizes="(min-width: 768px) 340px, 90vw"
                  onLoad={(event) => loaded(layer, event.currentTarget)}
                  onError={(event) => loaded(layer, event.currentTarget)}
                />
              </div>
            ))}
            {colors.length > 1 && offers === null ? (
              <>
                <button type="button" className="viewer-arrow" data-side="left" aria-label="Couleur précédente" onClick={() => go(-1)}>
                  ‹
                </button>
                <button type="button" className="viewer-arrow" data-side="right" aria-label="Couleur suivante" onClick={() => go(1)}>
                  ›
                </button>
              </>
            ) : null}
          </div>

          {/* Sous le téléphone : les photos et la story de la variante. Les cases vides (« à venir ») seulement dans les offres. */}
          <VariantMediaStrip media={shownMedia(product.variants, mediaReference)} label={`${product.name}, ${color.name}`} placeholder={offers !== null} />
        </div>

        <div className="viewer-info">
          {offers ? (
            // `key` : changer de couleur ou d'état repart d'un choix neuf (stockage, tri).
            <ViewerOffers
              key={`${color.name}-${offers}`}
              product={product}
              colorName={color.name}
              condition={offers}
              palette={palette}
              shownReference={shownReference}
              onShow={(variant) => {
                setShownReference(variant.reference);
                writeVariant(variant.reference);
              }}
              onBack={closeOffers}
            />
          ) : (
            <>
              <p className="viewer-name" aria-live="polite">
                {color.name}
              </p>
              <p className="viewer-count">
                {index + 1} / {colors.length}
              </p>
              <div className="viewer-dots" role="radiogroup" aria-label="Couleur" onKeyDown={onDotsKey}>
                {colors.map((one, i) => {
                  const off = !isAvailable(one, condition);
                  return (
                    <button
                      key={one.name}
                      ref={(element) => {
                        dotRefs.current[i] = element;
                      }}
                      type="button"
                      role="radio"
                      aria-checked={i === index}
                      aria-label={`${one.name}${off ? ", indisponible" : ""}`}
                      title={one.name}
                      tabIndex={i === index ? 0 : -1}
                      data-dim={off ? "" : undefined}
                      className={`viewer-dot ${outOfBudget(one.name) ? "out-of-budget" : ""}`}
                      style={{ backgroundColor: swatch(one.name) }}
                      onClick={() => pick(i)}
                    />
                  );
                })}
              </div>

              <div className="viewer-avail">
                {lines[0].available ? (
                  <>
                    <span className="viewer-badge" data-ok="">
                      Disponible en {lines[0].label.toLowerCase()}
                    </span>
                    <p className="viewer-text">{lines[0].text}</p>
                    {budget && outOfBudget(color.name) ? <p className="viewer-hint">Hors de votre budget ({budgetLabel(budget)}).</p> : null}
                    <button type="button" className={`viewer-cta ${outOfBudget(color.name) ? "out-of-budget" : ""}`} onClick={() => openOffers(lines[0].condition)}>
                      Voir les offres en {color.name} →
                    </button>
                  </>
                ) : (
                  <span className="viewer-badge">Pas disponible pour le moment</span>
                )}
                {unavailable && others.length > 0 ? (
                  <p className="viewer-hint">
                    Disponibles en {lines[0].label.toLowerCase()} :{" "}
                    {others.map((other, i) => (
                      <span key={other.name}>
                        {i > 0 ? " · " : ""}
                        {/* Ce bouton disparaît dès qu'on choisit : le focus va sur la pastille de la couleur choisie. */}
                        <button
                          type="button"
                          onClick={() => {
                            pick(other.index);
                            dotRefs.current[other.index]?.focus();
                          }}
                        >
                          {other.name}
                        </button>
                      </span>
                    ))}
                  </p>
                ) : null}
              </div>
              {/* Ordinateur seulement : remplit la colonne de droite. Sur téléphone, la même phrase est sous le conteneur (ProductFacts). */}
              <p className="viewer-desc">{product.description}</p>
              {/* Ordinateur seulement (02/12, remarque de Mehdi : la dernière étape paraissait vide, sans répéter ce que la
                  page dit déjà) : deux assurances d'achat qui ne figurent nulle part ailleurs sur cette page (les
                  caractéristiques, elles, sont dans le tableau dessous ou dans la carte). */}
              <ul className="viewer-assure">
                <li>Livraison partout en Algérie</li>
                <li>Paiement à la livraison</li>
              </ul>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
