"use client";

import Image from "next/image";
import PhotoSpinner from "@/components/ui/PhotoSpinner";
import { Stand } from "@/components/ui/StandPhoto";
import NeonLines from "@/features/home/NeonLines";
import { stagePhoto } from "@/features/home/stageLayout";
import { type CSSProperties, type KeyboardEvent, useState } from "react";
import { CONDITION_LABELS } from "@/config/catalog";
import { type Palette, swatchOf } from "@/config/colors";
import type { ProductDetail } from "@/types/api";
import { type ViewerParams, wrapIndex } from "./colorViewerRules";
import NewCard from "./NewCard";
import ModelStory from "./ModelStory";
import ProductFacts from "./ProductFacts";
import { ProductJourney } from "./ProductJourney";
import RefurbishedCard from "./RefurbishedCard";
import { modelSpecs } from "./specRows";
import UnitPicker from "./UnitPicker";
import { useBudget } from "./useBudget";
import { useSwipe } from "./useSwipe";
import VariantMediaStrip, { MediaLightbox, ZoomButton } from "./VariantMediaStrip";
import ViewerHeader from "./ViewerHeader";
import { galleryOf, shownMedia } from "./variantMediaRules";
import { deckOf, mainPhoto, startDeck, variantLine, variantSearch, variantTitle } from "./variantViewerRules";

// La page d'un PC ou d'une tablette (05/12, demande de Mehdi) : la visionneuse de la boutique, mais on glisse entre les
// VARIANTES en stock et non entre les couleurs. La grande photo est celle du produit ; dessous, les photos et la story de la
// variante affichée, son titre, sa couleur, sa configuration et son prix ; à côté (dessous sur téléphone), sa fiche complète.
// Les règles (ordre, départ, textes, adresse) sont dans variantViewerRules.ts.
export default function VariantExplorer({ product, palette, params }: { product: ProductDetail; palette: Palette; params: ViewerParams }) {
  const budget = useBudget();
  const [view, setView] = useState(() => ({ ...startDeck(product.variants, params, budget), direction: 1 as 1 | -1 }));
  // Neuf ou Occasion est choisi avant cette page (18/12) : l'état est celui de l'adresse, il ne change plus ici.
  const { condition } = view;
  const deck = deckOf(product.variants, condition);
  const current = deck[view.index];
  const title = current ? variantTitle(condition, view.index, deck.length) : null;
  const color = current?.options.Couleur;
  const swatch = color ? swatchOf(color, palette) : null;
  const specs = modelSpecs(product, condition === "new");
  const photo = mainPhoto(product, current);
  // La fenêtre en grand : le rang de la photo ouverte, null quand elle est fermée. La principale est la première.
  const [zoom, setZoom] = useState<number | null>(null);
  const main = photo.startsWith("http") ? stagePhoto(photo) : null;
  const media = shownMedia(product.variants, current?.reference ?? null);
  const gallery = galleryOf(main, media);
  const mediaLabel = `${product.name}, ${title ?? ""}`;

  // L'adresse suit l'affichage, sans empiler d'historique : copier le lien ramène sur cette variante.
  function show(index: number, direction: 1 | -1) {
    setView({ condition, index, direction });
    const url = new URL(window.location.href);
    url.search = variantSearch(url.search.slice(1), condition, deck[index]?.reference ?? null);
    window.history.replaceState(null, "", url);
  }

  function go(delta: 1 | -1) {
    if (deck.length > 1) show(wrapIndex(deck.length, view.index, delta), delta);
  }

  const startSwipe = useSwipe(go);
  // Les puces, comme le stockage d'un neuf : dans l'en-tête de la fiche qu'elles changent.
  const options = deck.length > 1 ? <UnitPicker units={deck} current={view.index} onPick={(index) => show(index, index < view.index ? -1 : 1)} /> : undefined;

  function onKey(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "ArrowLeft") go(-1);
    if (event.key === "ArrowRight") go(1);
  }

  return (
    <>
      <ProductJourney product={product} condition={condition} choice={title} />
      <section className="viewer neon-deco" aria-label={`Variantes du ${product.name}`} style={{ "--viewer-dir": view.direction } as CSSProperties}>
        <ViewerHeader title={product.name} brand={product.brand?.name} condition={condition} />
        <div className="viewer-cols" data-variants="">
          <div className="viewer-left neon-deco">
            {/* La couleur, en pastille sous la photo (26/12, demande de Mehdi : son nom et son rond sur tous les écrans). */}
            <div className="viewer-photo">
              <div
                className="viewer-frame"
                tabIndex={0}
                role="group"
                aria-roledescription="carrousel"
                aria-label="Photo du produit, flèches gauche et droite pour changer de variante"
                onKeyDown={onKey}
                onPointerDown={startSwipe}
              >
                <div className="viewer-neon">
                  <NeonLines id="variantes" halo />
                </div>
                <Stand />
                {/* `key` : la photo est souvent la même d'une variante à l'autre, son entrée en glissant montre qu'on a changé. */}
                <div key={`${condition}-${current?.reference ?? ""}`} className="viewer-layer viewer-slide" data-front="">
                  <Image
                    src={stagePhoto(photo)}
                    alt={product.name}
                    fill
                    unoptimized
                    loading="eager"
                    draggable={false}
                    sizes="(min-width: 768px) 340px, 90vw"
                  />
                </div>
                <PhotoSpinner />
                {main ? <ZoomButton src={main} onZoom={() => setZoom(0)} /> : null}
              </div>
              {color ? (
                <p className="viewer-unit-color viewer-photo-color">
                  {/* Le rond est toujours là ; sans teinte connue (liste « Couleurs » du back-office) il reste vide, en pointillés. */}
                  <span aria-hidden="true" data-unknown={swatch ? undefined : ""} style={swatch ? { background: swatch } : undefined} />
                  {color}
                </p>
              ) : null}
            </div>

            {/* Juste sous la photo : la configuration sur une ligne, puis les photos et la story de CETTE variante. */}
            {current ? (
              <div className="viewer-unit">
                <p className="viewer-name sr-only" aria-live="polite">
                  {title}
                </p>
                <p className="viewer-text">{variantLine(current, product.category.kind)}</p>
                {condition === "new" ? <p className="viewer-text">{current.stock} en stock</p> : null}
              </div>
            ) : (
              <div className="viewer-unit">
                <span className="viewer-badge">Pas disponible en {CONDITION_LABELS[condition].toLowerCase()} pour le moment</span>
              </div>
            )}

            <VariantMediaStrip media={media} label={mediaLabel} onOpen={(index) => setZoom(main ? index + 1 : index)} />
            {zoom !== null ? <MediaLightbox media={gallery} start={zoom} label={mediaLabel} onClose={() => setZoom(null)} /> : null}
          </div>

          <div className="viewer-info">
            {current ? (
              <div className="viewer-offers">
                {condition === "new" ? (
                  <NewCard variant={current} kind={product.category.kind} specs={specs} options={options} />
                ) : (
                  <RefurbishedCard variant={current} kind={product.category.kind} palette={palette} specs={specs} options={options} />
                )}
              </div>
            ) : null}
          </div>
        </div>
      </section>
      {current ? (
        <ModelStory product={product} condition={condition} />
      ) : (
        // Rien à vendre dans cet état : pas de fiche au-dessus, donc le tableau complet ici.
        <ProductFacts product={product} condition={condition} withFixedOptions={condition === "new"} />
      )}
    </>
  );
}
