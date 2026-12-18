"use client";

import Image from "next/image";
import { Stand } from "@/components/ui/StandPhoto";
import NeonLines from "@/features/home/NeonLines";
import { stagePhoto } from "@/features/home/stageLayout";
import { type CSSProperties, type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import ViewerHeader from "./ViewerHeader";
import { type Palette, swatchOf } from "@/config/colors";
import type { ProductDetail } from "@/types/api";
import {
  alternatives,
  availabilityLines,
  isAvailable,
  requestedVariant,
  startView,
  type ViewerParams,
  viewerColors,
  viewerSearch,
  withVariant,
  wrapIndex,
} from "./colorViewerRules";
import { kindIcon } from "./colors";
import type { JourneyCondition } from "./journey";
import { colorVariants } from "./variantChoice";
import { galleryOf, shownMedia } from "./variantMediaRules";
import VariantMediaStrip, { MediaLightbox, ZoomButton } from "./VariantMediaStrip";
import { BudgetControl } from "./BudgetNote";
import { inBudget, priceOutOfBudget } from "./budget";
import { useBudget } from "./useBudget";
import ViewerOffers from "./ViewerOffers";

// La visionneuse de couleurs (25/11, demande de Mehdi) : l'étape Couleur n'est pas qu'une étape d'achat,
// c'est une référence. Un grand téléphone qui change de couleur en fondu, le nom de la couleur toujours
// visible, des pastilles, et dessous la disponibilité : une information, jamais un blocage. Toutes les
// couleurs du modèle sont montrées ; une couleur indisponible est seulement un peu assombrie.
// Neuf scellé ou Occasion se choisit avant cette page (18/12, demande de Mehdi) : les couleurs assombries et la
// disponibilité suivent l'état de l'adresse.
// La logique (couleurs, texte, indices) est dans colorViewerRules.ts ; ici, le geste et le fondu.
// Deux modes à droite du téléphone (25/11, demande de Mehdi) : « couleurs » (nom, pastilles, disponibilité) et
// « offres » (le choix d'achat de la couleur, voir ViewerOffers). Le téléphone ne bouge pas de l'un à l'autre.

// `index` : la couleur que porte la couche, pour assombrir la photo selon l'état choisi (qui change sans refaire le fondu).
type Layer = { src: string; alt: string; index: number };

export default function ColorViewer({
  product,
  palette,
  params,
  condition,
  onOffersChange,
}: {
  product: ProductDetail;
  palette: Palette;
  params: ViewerParams;
  // Neuf scellé ou Occasion, choisi avant cette page (18/12) : il ne change plus ici.
  condition: JourneyCondition;
  // Prévenu quand les offres s'ouvrent ou se ferment (et au départ) : la page cache alors son tableau de caractéristiques, déjà
  // fondu dans la carte de l'appareil (ColorsExplorer).
  onOffersChange?: (offers: JourneyCondition | null, color: string | null) => void;
}) {
  const colors = useMemo(() => viewerColors(product), [product]);
  const budget = useBudget();
  const photoOf = (index: number) => {
    const photo = colors[index]?.photoUrl;
    return photo ? stagePhoto(photo) : kindIcon(product.category.kind);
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
  // La fenêtre en grand : le rang de la photo ouverte, null quand elle est fermée. La principale est la première.
  const [zoom, setZoom] = useState<number | null>(null);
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
  function writeAddress(name: string, offersOpen: boolean) {
    const url = new URL(window.location.href);
    url.search = viewerSearch(url.search.slice(1), name, offersOpen, condition);
    window.history.replaceState(null, "", url);
  }

  // La variante choisie (Occasion 2…) est dans l'adresse : copier le lien ramène sur ce même appareil.
  function writeVariant(reference: string) {
    const url = new URL(window.location.href);
    url.search = withVariant(url.search.slice(1), reference);
    window.history.replaceState(null, "", url);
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

  function onDotsKey(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const next = wrapIndex(colors.length, index, event.key === "ArrowRight" ? 1 : -1);
    pick(next);
    dotRefs.current[next]?.focus();
  }

  if (colors.length === 0) {
    return null;
  }

  const color = colors[index];
  const swatch = (name: string) => swatchOf(name, palette) ?? "#888888";
  const lines = availabilityLines(product.slug, color, condition);
  const others = alternatives(colors, condition, index);
  const unavailable = !isAvailable(color, condition);
  // Une couleur dont aucun appareil en stock ne rentre dans le budget est grisée, pas cachée.
  const outOfBudget = (name: string) => priceOutOfBudget(colorVariants(product, name, condition).filter((variant) => variant.stock > 0).map((variant) => variant.price), budget);
  // Les photos et la story sous le téléphone (06/12, remarque de Mehdi : une photo ajoutée n'apparaissait qu'après « Voir les
  // offres ») : dans les offres, celles de la variante choisie (`shownReference`) ; sur l'écran des couleurs, celles de la variante
  // sur laquelle « Voir les offres » s'ouvrirait (la moins chère de la couleur dans l'état choisi), pour que rien ne change
  // en cliquant.
  const mediaReference = offers !== null ? shownReference : (colorVariants(product, color.name, condition)[0]?.reference ?? null);

  const main = color.photoUrl ? stagePhoto(color.photoUrl) : null;
  const media = shownMedia(product.variants, mediaReference);
  const mediaLabel = `${product.name}, ${color.name}`;

  return (
    <section
      className="viewer neon-deco"
      aria-label={`Couleurs du ${product.name}`}
      style={{ "--viewer-dir": direction } as CSSProperties}
    >
      <ViewerHeader title={product.name} condition={condition} />

      <div className="viewer-cols">
        {/* La photo et ses médias : un conteneur à décor sur grand écran (05/12), rien de plus sur téléphone. */}
        <div className="viewer-left neon-deco">
          <div className="viewer-frame">
            <div className="viewer-neon">
              <NeonLines id="couleurs" />
            </div>
            <Stand />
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
            {main ? <ZoomButton src={main} onZoom={() => setZoom(0)} /> : null}
          </div>

          {/* Sous le téléphone : les photos et la story de la variante. Les cases vides (« à venir ») seulement dans les offres. */}
          <VariantMediaStrip media={media} label={mediaLabel} placeholder={offers !== null} onOpen={() => setZoom(main ? 1 : 0)} />
          {zoom !== null ? <MediaLightbox media={galleryOf(main, media)} start={zoom} label={mediaLabel} onClose={() => setZoom(null)} /> : null}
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
                  // Le nombre de variantes de cette couleur, sur le rond, façon notification (18/12).
                  const variants = one[condition]?.count ?? 0;
                  return (
                    <button
                      key={one.name}
                      ref={(element) => {
                        dotRefs.current[i] = element;
                      }}
                      type="button"
                      role="radio"
                      aria-checked={i === index}
                      aria-label={`${one.name}${off ? ", indisponible" : ""}${variants ? `, ${variants} variante${variants > 1 ? "s" : ""}` : ""}`}
                      title={one.name}
                      tabIndex={i === index ? 0 : -1}
                      data-dim={off ? "" : undefined}
                      className={`viewer-dot ${outOfBudget(one.name) ? "out-of-budget" : ""}`}
                      style={{ backgroundColor: swatch(one.name) }}
                      onClick={() => pick(i)}
                    >
                      {variants > 0 ? (
                        <span className="viewer-dot-count" aria-hidden="true">
                          {variants}
                        </span>
                      ) : null}
                    </button>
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
                    {outOfBudget(color.name) ? (
                      <div className="viewer-hint budget-text">
                        Hors de votre budget. <BudgetControl variant="link" />
                      </div>
                    ) : null}
                    <button type="button" className="viewer-cta" onClick={() => openOffers(lines[0].condition)}>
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
