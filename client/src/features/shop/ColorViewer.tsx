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
  isAvailable,
  requestedVariant,
  startIndex,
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
import { priceOutOfBudget } from "./budget";
import { useBudget } from "./useBudget";
import ColorRipple from "./ColorRipple";
import SoldOutColor from "./SoldOutColor";
import ViewerOffers from "./ViewerOffers";

// La visionneuse de couleurs (25/11, demande de Mehdi) : l'étape Couleur n'est pas qu'une étape d'achat,
// c'est une référence. Un grand téléphone qui change de couleur en fondu, le nom de la couleur toujours
// visible, des pastilles, et dessous la disponibilité : une information, jamais un blocage. Toutes les
// couleurs du modèle sont montrées ; une couleur indisponible est seulement un peu assombrie.
// Neuf scellé ou Occasion se choisit avant cette page (18/12, demande de Mehdi) : les couleurs assombries et la
// disponibilité suivent l'état de l'adresse.
// La logique (couleurs, texte, indices) est dans colorViewerRules.ts ; ici, le geste et le fondu.
// Une seule étape (23/12, demande de Mehdi) : les ronds de couleur sont sous la photo, et à côté on a directement les offres de
// la couleur (ViewerOffers), ou « pas disponible » et les couleurs en stock. Avant, il fallait choisir la couleur, puis ouvrir ses offres.

// `index` : la couleur que porte la couche, pour assombrir la photo selon l'état choisi (qui change sans refaire le fondu).
type Layer = { src: string; alt: string; index: number };

export default function ColorViewer({
  product,
  palette,
  params,
  condition,
  onColorChange,
}: {
  product: ProductDetail;
  palette: Palette;
  params: ViewerParams;
  // Neuf scellé ou Occasion, choisi avant cette page (18/12) : il ne change plus ici.
  condition: JourneyCondition;
  // Prévenu de la couleur montrée (null : elle n'est pas en stock), au départ puis à chaque changement.
  onColorChange?: (color: string | null) => void;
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

  const [start] = useState(() => startIndex(colors, condition, params));
  const [index, setIndex] = useState(start);
  // En stock : ses offres sont à côté de la photo. Ce n'est pas un état à part : il se déduit de la couleur montrée.
  const available = colors.length > 0 && isAvailable(colors[index], condition);
  useEffect(() => {
    onColorChange?.(available ? colors[index].name : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, available]);
  // La variante dont les photos et la vidéo sont montrées sous le téléphone (26/11) : celle choisie dans les offres, ou
  // celle d'un lien de story (`?variante=`). Aucune pour une couleur épuisée : les médias suivent la variante, jamais la couleur.
  const [shownReference, setShownReference] = useState<string | null>(() => requestedVariant(product, colors, condition, params));
  const [direction, setDirection] = useState<1 | -1>(1);
  // Deux couches pour le fondu : la nouvelle photo se charge dans la couche cachée, puis passe devant.
  const [layers, setLayers] = useState<[Layer, Layer]>(() => [layerOf(start), layerOf(0)]);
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

  // L'eau d'une couleur à l'autre (ColorRipple) ; null : rien en cours.
  const [ripple, setRipple] = useState<{ id: number; before: HTMLImageElement; after: HTMLImageElement; from: number } | null>(null);
  // Les photos préchargées, et celle qui est devant : l'eau part de l'une vers l'autre.
  const photos = useRef(new Map<string, HTMLImageElement>());
  const shown = useRef<Layer>(layers[0]);

  // Précharger toutes les photos : le premier passage ne doit pas attendre une image. `crossOrigin` : sans lui, le navigateur
  // interdit à l'eau de lire une photo qui vient de Cloudinary.
  useEffect(() => {
    colors.forEach((_, i) => {
      const image = new window.Image();
      image.crossOrigin = "anonymous";
      image.src = photoOf(i);
      photos.current.set(photoOf(i), image);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colors]);

  // De quoi jouer l'eau, ou null (le fondu suffit) : une photo pas encore préchargée, ou des animations réduites.
  function water(old: Layer, next: Layer) {
    const before = photos.current.get(old.src);
    const after = photos.current.get(next.src);
    if (!before?.naturalWidth || !after?.naturalWidth || old.src === next.src || matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
    // L'onde part du bas, du côté du rond choisi.
    const frame = layerRefs.current[0]?.parentElement?.getBoundingClientRect();
    const dot = dotRefs.current[next.index]?.getBoundingClientRect();
    const from = frame && dot ? (dot.left + dot.width / 2 - frame.left) / frame.width - 0.5 : 0;
    return { id: change.current, before, after, from: Math.max(-0.5, Math.min(0.5, from)) };
  }

  // La photo demandée passe devant, l'ancienne s'efface (sous l'eau, qui la remplace le temps du passage).
  function flip(layer: 0 | 1, incoming: Layer) {
    setRipple(water(shown.current, incoming));
    shown.current = incoming;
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
    // Les offres de la nouvelle couleur diront laquelle de ses variantes est montrée (`onShow`).
    setShownReference(null);
    setWaiting(layer);
    setLayers((prev) => (layer === 0 ? [incoming, prev[1]] : [prev[0], incoming]));
    if (alreadyThere) {
      window.setTimeout(() => {
        if (change.current === mine) flip(layer, incoming);
      }, 40);
    }
    // La couleur affichée est dans l'adresse (lien à partager, « précédent »), sans empiler d'historique.
    writeAddress(colors[target].name);
  }

  // L'adresse suit l'affichage, sans empiler d'historique : l'état, la couleur, et la variante choisie (Occasion 2…). Copier le
  // lien ramène sur ce même appareil.
  function writeAddress(name: string, reference?: string) {
    const url = new URL(window.location.href);
    const search = viewerSearch(url.search.slice(1), name, condition);
    url.search = reference ? withVariant(search, reference) : search;
    window.history.replaceState(null, "", url);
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
      flip(layer, layers[layer]);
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
  const others = alternatives(colors, condition, index);
  // Une couleur dont aucun appareil en stock ne rentre dans le budget est grisée, pas cachée.
  const outOfBudget = (name: string) => priceOutOfBudget(colorVariants(product, name, condition).filter((variant) => variant.stock > 0).map((variant) => variant.price), budget);
  // Les photos et la story sous le téléphone sont celles d'UN appareil : la variante choisie (`shownReference`).
  const main = color.photoUrl ? stagePhoto(color.photoUrl) : null;
  const media = shownMedia(product.variants, shownReference);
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
              <NeonLines id="couleurs" halo />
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
            {ripple ? <ColorRipple key={ripple.id} before={ripple.before} after={ripple.after} from={ripple.from} onDone={() => setRipple(null)} /> : null}
            {main ? <ZoomButton src={main} onZoom={() => setZoom(0)} /> : null}
          </div>

          {/* Les couleurs, toujours sous la photo. Une seule couleur : rien à choisir. */}
          {colors.length > 1 ? (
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
          ) : null}

          {/* Sous le téléphone : les photos et la story de la variante. */}
          <VariantMediaStrip media={media} label={mediaLabel} onOpen={() => setZoom(main ? 1 : 0)} />
          {zoom !== null ? <MediaLightbox media={galleryOf(main, media)} start={zoom} label={mediaLabel} onClose={() => setZoom(null)} /> : null}
        </div>

        <div className="viewer-info">
          {available ? (
            // `key` : changer de couleur repart d'un choix neuf (stockage, tri).
            <ViewerOffers
              key={color.name}
              product={product}
              colorName={color.name}
              condition={condition}
              palette={palette}
              shownReference={shownReference}
              onShow={(variant) => {
                setShownReference(variant.reference);
                writeAddress(color.name, variant.reference);
              }}
            />
          ) : (
            <SoldOutColor
              product={product}
              color={color}
              condition={condition}
              others={others.map((other) => ({ color: colors[other.index], index: other.index }))}
              photoOf={(one) => photoOf(colors.indexOf(one))}
              outOfBudget={outOfBudget}
              onPick={(target) => {
                pick(target);
                // La carte cliquée disparaît : le focus va sur le rond de la couleur choisie, et la photo revient à l'écran
                // (sur téléphone, les dernières cartes sont bien plus bas).
                dotRefs.current[target]?.focus({ preventScroll: true });
                layerRefs.current[0]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
              }}
            />
          )}
        </div>
      </div>
    </section>
  );
}
