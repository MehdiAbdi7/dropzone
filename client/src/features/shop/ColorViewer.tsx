"use client";

import Image from "next/image";
import PhotoSpinner from "@/components/ui/PhotoSpinner";
import { Stand } from "@/components/ui/StandPhoto";
import NeonLines from "@/features/home/NeonLines";
import { stagePhoto } from "@/features/home/stageLayout";
import { useEffect, useMemo, useRef, useState } from "react";
import ViewerHeader from "./ViewerHeader";
import { type Palette, swatchOf } from "@/config/colors";
import type { ProductDetail } from "@/types/api";
import {
  alternatives,
  isAvailable,
  offerVariants,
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
import { galleryOf, shownMedia } from "./variantMediaRules";
import VariantMediaStrip, { MediaLightbox, ZoomButton } from "./VariantMediaStrip";
import { inBudget } from "./budget";
import { useBudget } from "./useBudget";
import ColorDots from "./ColorDots";
import SoldOutColor from "./SoldOutColor";
import ViewerOffers from "./ViewerOffers";
import DealBand from "@/components/ui/DealBand";

// La visionneuse de couleurs (25/11, demande de Mehdi) : l'étape Couleur n'est pas qu'une étape d'achat,
// c'est une référence. Un grand téléphone qui change de couleur en fondu, le nom de la couleur toujours
// visible, des pastilles, et dessous la disponibilité : une information, jamais un blocage. Toutes les
// couleurs du modèle sont montrées, dans leur vraie teinte ; une couleur indisponible a seulement sa pastille barrée.
// Neuf scellé ou Occasion se choisit avant cette page (18/12, demande de Mehdi) : les pastilles barrées et la
// disponibilité suivent l'état de l'adresse.
// La logique (couleurs, texte, indices) est dans colorViewerRules.ts ; ici, le geste et le fondu.
// Une seule étape (23/12, demande de Mehdi) : les ronds de couleur sont sous la photo, et à côté on a directement les offres de
// la couleur (ViewerOffers), ou « pas disponible » et les couleurs en stock. Avant, il fallait choisir la couleur, puis ouvrir ses offres.

type Layer = { src: string; alt: string };

import { variantUsage } from "./usage";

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
  });

  const [start] = useState(() =>
    startIndex(colors, condition, params, (name) => !budget || offerVariants(product, name, condition).some((variant) => inBudget(variant.price, budget))),
  );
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
  // Deux couches : la nouvelle photo se charge dans la couche cachée, puis passe devant en balayant l'autre (`color-enters`,
  // color-viewer.css, le même que sur les cartes de résultats). `flipped` : au moins un passage a eu lieu.
  const [layers, setLayers] = useState<[Layer, Layer]>(() => [layerOf(start), layerOf(0)]);
  const [front, setFront] = useState<0 | 1>(0);
  const [flipped, setFlipped] = useState(false);
  const [waiting, setWaiting] = useState<0 | 1 | null>(null);
  const frontRef = useRef<0 | 1>(0);
  // La photo que porte chaque couche.
  const srcs = useRef<[string, string]>([layers[0].src, layers[1].src]);
  // Le changement en attente de chargement : un chargement périmé (clics rapides) est ignoré.
  const pending = useRef<{ layer: 0 | 1; src: string } | null>(null);
  // La fenêtre en grand : le rang de la photo ouverte, null quand elle est fermée. La principale est la première.
  const [zoom, setZoom] = useState<number | null>(null);
  const dotRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const layerRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Précharger toutes les photos : le premier passage ne doit pas attendre une image.
  useEffect(() => {
    colors.forEach((_, i) => {
      new window.Image().src = photoOf(i);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colors]);

  // La photo demandée passe devant, l'ancienne s'efface dessous.
  function flip(layer: 0 | 1) {
    pending.current = null;
    frontRef.current = layer;
    setFront(layer);
    setFlipped(true);
    setWaiting(null);
  }

  function show(next: number, dir: 1 | -1) {
    const target = wrapIndex(colors.length, next, 0);
    const layer = (1 - frontRef.current) as 0 | 1;
    const incoming = layerOf(target);
    // La couche cachée a déjà cette photo (retour à la couleur d'avant) : le navigateur ne lance alors
    // aucun nouveau chargement, donc aucun événement `onLoad` à attendre. Elle passe devant tout de suite.
    const alreadyThere = srcs.current[layer] === incoming.src && pending.current?.layer !== layer;
    srcs.current[layer] = incoming.src;
    pending.current = alreadyThere ? null : { layer, src: new URL(incoming.src, window.location.href).href };
    setDirection(dir);
    setIndex(target);
    // Les offres de la nouvelle couleur diront laquelle de ses variantes est montrée (`onShow`).
    setShownReference(null);
    setWaiting(layer);
    setLayers((prev) => (layer === 0 ? [incoming, prev[1]] : [prev[0], incoming]));
    if (alreadyThere) flip(layer);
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
      flip(layer);
    }
  }

  if (colors.length === 0) {
    return null;
  }

  const color = colors[index];
  const others = alternatives(colors, condition, index);
  const swatch = swatchOf(color.name, palette);
  // Les photos et la story sous le téléphone sont celles d'UN appareil : la variante choisie (`shownReference`).
  const main = color.photoUrl ? stagePhoto(color.photoUrl) : null;
  const media = shownMedia(product.variants, shownReference);
  const mediaLabel = `${product.name}, ${color.name}`;

  return (
    <section
      className="viewer neon-deco"
      aria-label={`Couleurs du ${product.name}`}
    >
      <ViewerHeader title={product.name} brand={product.brand?.name} condition={condition} usage={variantUsage(product.specs["Usage"], product.variants.find((variant) => variant.reference === shownReference)?.usage)} />
      {product.variants.find((variant) => variant.reference === shownReference)?.featured ? <DealBand /> : null}

      <div className="viewer-cols">
        {/* La photo et ses médias : un conteneur à décor sur grand écran (05/12), rien de plus sur téléphone. */}
        <div className="viewer-left neon-deco">
          <div className="viewer-photo">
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
                  className={`viewer-layer ${!flipped || waiting === layer ? "" : front === layer ? "color-enters" : "color-leaves"}`}
                  data-side={direction === 1 ? "right" : "left"}
                  data-front={front === layer ? "" : undefined}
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
              <PhotoSpinner />
              {main ? <ZoomButton src={main} onZoom={() => setZoom(0)} /> : null}
            </div>
            {/* Le nom de la couleur et son rond (26/12, demande de Mehdi), sous la photo : posé dessus, il cachait l'appareil. */}
            <p className="viewer-unit-color viewer-photo-color">
              <span aria-hidden="true" data-unknown={swatch ? undefined : ""} style={swatch ? { background: swatch } : undefined} />
              {color.name}
            </p>
          </div>

          {/* Les couleurs, toujours sous la photo. Une seule couleur : rien à choisir. */}
          {colors.length > 1 ? (
            <ColorDots
              colors={colors.map((one) => ({ name: one.name, off: !isAvailable(one, condition), count: one[condition]?.count }))}
              current={index}
              palette={palette}
              dots={dotRefs}
              onPick={pick}
            />
          ) : null}

          {/* Sous le téléphone : les photos et la story de la variante. */}
          <VariantMediaStrip media={media} label={mediaLabel} onOpen={(index) => setZoom(main ? index + 1 : index)} />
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
