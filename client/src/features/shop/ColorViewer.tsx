"use client";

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
import ColorPhoto from "./ColorPhoto";
import { request } from "./photosAhead";
import SoldOutColor from "./SoldOutColor";
import Spray, { tinted } from "./Spray";
import ViewerOffers from "./ViewerOffers";

// La visionneuse de couleurs (25/11, demande de Mehdi) : l'étape Couleur n'est pas qu'une étape d'achat,
// c'est une référence. Un grand téléphone qui tourne sur son socle d'une couleur à l'autre (ColorPhoto), le nom de la couleur toujours
// visible, des pastilles, et dessous la disponibilité : une information, jamais un blocage. Toutes les
// couleurs du modèle sont montrées, dans leur vraie teinte ; une couleur indisponible a seulement sa pastille barrée.
// Neuf scellé ou Occasion se choisit avant cette page (18/12, demande de Mehdi) : les pastilles barrées et la
// disponibilité suivent l'état de l'adresse.
// La logique (couleurs, texte, indices) est dans colorViewerRules.ts ; ici, la couleur montrée.
// Une seule étape (23/12, demande de Mehdi) : les ronds de couleur sont sous la photo, et à côté on a directement les offres de
// la couleur (ViewerOffers), ou « pas disponible » et les couleurs en stock. Avant, il fallait choisir la couleur, puis ouvrir ses offres.

const SIZES = "(min-width: 768px) 340px, 90vw";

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
  const photoOf = (index: number) => colors[index]?.photoUrl ?? kindIcon(product.category.kind);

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
  // La fenêtre en grand : le rang de la photo ouverte, null quand elle est fermée. La principale est la première.
  const [zoom, setZoom] = useState<number | null>(null);
  const dotRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const frameRef = useRef<HTMLDivElement>(null);

  // Précharger toutes les photos : le premier passage ne doit pas attendre une image.
  useEffect(() => {
    colors.forEach((_, i) => {
      request(photoOf(i), SIZES, "low", false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colors]);

  // L'adresse suit l'affichage, sans empiler d'historique : l'état, la couleur, et la variante choisie (Occasion 2…). Copier le
  // lien ramène sur ce même appareil.
  function writeAddress(name: string, reference?: string) {
    const url = new URL(window.location.href);
    const search = viewerSearch(url.search.slice(1), name, condition);
    url.search = reference ? withVariant(search, reference) : search;
    window.history.replaceState(null, "", url);
  }

  function pick(target: number) {
    if (target === index) return;
    setIndex(target);
    // Les offres de la nouvelle couleur diront laquelle de ses variantes est montrée (`onShow`).
    setShownReference(null);
    // La couleur affichée est dans l'adresse (lien à partager, « précédent »), sans empiler d'historique.
    writeAddress(colors[target].name);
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
  // Le socle tourne comme sur la Boutique, en boucle (30/12, demande de Mehdi).
  const beside = (delta: 1 | -1) => wrapIndex(colors.length, index, delta);
  const turn =
    colors.length > 1
      ? {
          beside: (delta: 1 | -1) => ({ src: photoOf(beside(delta)), index: beside(delta) }),
          onTurn: (delta: 1 | -1) => pick(beside(delta)),
          peekAfter: 600,
        }
      : undefined;

  return (
    <section
      className="viewer neon-deco"
      aria-label={`Couleurs du ${product.name}`}
    >
      <ViewerHeader title={product.name} brand={product.brand?.name} condition={condition} deal={product.variants.find((variant) => variant.reference === shownReference)?.featured} />

      <div className="viewer-cols">
        {/* La photo et ses médias : un conteneur à décor sur grand écran (05/12), rien de plus sur téléphone. */}
        <div className="viewer-left neon-deco">
          <div className="viewer-photo">
            <div ref={frameRef} className="viewer-frame" {...tinted(swatch)}>
              <ColorPhoto
                src={photoOf(index)}
                index={index}
                sizes={SIZES}
                alt={mediaLabel}
                large
                backdrop={<Spray />}
                zoom={main ? <ZoomButton src={main} onZoom={() => setZoom(0)} /> : null}
                turn={turn}
              />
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
          {zoom !== null ? <MediaLightbox media={galleryOf(main, media)} start={zoom} label={mediaLabel} tint={swatch} onClose={() => setZoom(null)} /> : null}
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
              photoOf={(one) => stagePhoto(photoOf(colors.indexOf(one)))}
              onPick={(target) => {
                pick(target);
                // La carte cliquée disparaît : le focus va sur le rond de la couleur choisie, et la photo revient à l'écran
                // (sur téléphone, les dernières cartes sont bien plus bas).
                dotRefs.current[target]?.focus({ preventScroll: true });
                frameRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
              }}
            />
          )}
        </div>
      </div>
    </section>
  );
}
