"use client";

import Image from "next/image";
import { type CSSProperties, type KeyboardEvent, useState } from "react";
import { CONDITION_LABELS } from "@/config/catalog";
import { type Palette, swatchOf } from "@/config/colors";
import { formatPrice } from "@/lib/format";
import type { ProductDetail } from "@/types/api";
import { type ViewerParams, wrapIndex } from "./colorViewerRules";
import type { JourneyCondition } from "./journey";
import NewCard from "./NewCard";
import { uniformPhoto } from "./photos";
import ProductFacts from "./ProductFacts";
import { ProductJourney } from "./ProductJourney";
import RefurbishedCard from "./RefurbishedCard";
import { modelSpecs } from "./specRows";
import { useSwipe } from "./useSwipe";
import VariantMediaStrip from "./VariantMediaStrip";
import { shownMedia } from "./variantMediaRules";
import { deckOf, mainPhoto, startDeck, variantLine, variantSearch, variantTitle } from "./variantViewerRules";

const CONDITIONS: JourneyCondition[] = ["new", "refurbished"];
// Au-delà, les traits ne se lisent plus : « Occasion 3 sur 12 » suffit.
const MAX_BARS = 8;

// La page d'un PC ou d'une tablette (05/12, demande de Mehdi) : la visionneuse de la boutique, mais on glisse entre les
// VARIANTES en stock et non entre les couleurs. La grande photo est celle du produit ; dessous, les photos et la story de la
// variante affichée, son titre, sa couleur, sa configuration et son prix ; à côté (dessous sur téléphone), sa fiche complète.
// Les règles (ordre, départ, textes, adresse) sont dans variantViewerRules.ts.
export default function VariantExplorer({ product, palette, params }: { product: ProductDetail; palette: Palette; params: ViewerParams }) {
  const [view, setView] = useState(() => ({ ...startDeck(product.variants, params), direction: 1 as 1 | -1 }));
  const { condition } = view;
  const deck = deckOf(product.variants, condition);
  const current = deck[view.index];
  const title = current ? variantTitle(condition, view.index, deck.length) : null;
  const color = current?.options.Couleur;
  const swatch = color ? swatchOf(color, palette) : null;
  const specs = modelSpecs(product, condition === "new");
  const photo = mainPhoto(product, current);

  // L'adresse suit l'affichage, sans empiler d'historique : copier le lien ramène sur cette variante.
  function show(next: JourneyCondition, index: number, direction: 1 | -1) {
    setView({ condition: next, index, direction });
    const url = new URL(window.location.href);
    url.search = variantSearch(url.search.slice(1), next, deckOf(product.variants, next)[index]?.sku ?? null);
    window.history.replaceState(null, "", url);
  }

  function go(delta: 1 | -1) {
    if (deck.length > 1) show(condition, wrapIndex(deck.length, view.index, delta), delta);
  }

  const startSwipe = useSwipe(go);

  function onKey(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "ArrowLeft") go(-1);
    if (event.key === "ArrowRight") go(1);
  }

  return (
    <>
      <ProductJourney product={product} current="color" condition={null} color={null} choice={title} />
      <section className="viewer neon-deco" aria-label={`Variantes du ${product.name}`} style={{ "--viewer-dir": view.direction } as CSSProperties}>
        <p className="text-gradient viewer-brand">DropZone</p>
        <h1 className="poster-title viewer-title">{product.name}</h1>
        <p className="viewer-sub">NOS APPAREILS EN STOCK</p>
        <div className="viewer-switch" role="radiogroup" aria-label="Neuf scellé ou occasion">
          {CONDITIONS.map((one) => {
            const count = deckOf(product.variants, one).length;
            return (
              <button
                key={one}
                type="button"
                role="radio"
                aria-checked={condition === one}
                className="viewer-switch-btn"
                data-empty={count > 0 ? undefined : ""}
                onClick={() => (one === condition ? undefined : show(one, 0, 1))}
              >
                {CONDITION_LABELS[one]}
                {count > 0 ? ` · ${count}` : ""}
              </button>
            );
          })}
        </div>

        <div className="viewer-cols" data-variants="">
          <div className="viewer-left neon-deco">
            <div
              className="viewer-frame"
              tabIndex={0}
              role="group"
              aria-roledescription="carrousel"
              aria-label="Photo du produit, flèches gauche et droite pour changer de variante"
              onKeyDown={onKey}
              onPointerDown={startSwipe}
            >
              <div className="viewer-glow" style={{ "--glow-c": swatch ?? "#888888" } as CSSProperties} />
              {/* `key` : la photo est souvent la même d'une variante à l'autre, son entrée en glissant montre qu'on a changé. */}
              <div key={`${condition}-${current?.sku ?? ""}`} className="viewer-layer viewer-slide" data-front="">
                <Image
                  src={uniformPhoto(photo, "model")}
                  alt={product.name}
                  fill
                  unoptimized
                  loading="eager"
                  draggable={false}
                  sizes="(min-width: 768px) 340px, 90vw"
                />
              </div>
              {deck.length > 1 ? (
                <>
                  <button type="button" className="viewer-arrow" data-side="left" aria-label="Variante précédente" onClick={() => go(-1)}>
                    ‹
                  </button>
                  <button type="button" className="viewer-arrow" data-side="right" aria-label="Variante suivante" onClick={() => go(1)}>
                    ›
                  </button>
                </>
              ) : null}
            </div>

            {/* Sous la photo : les photos et la story de CETTE variante (rien si elle n'en a pas). */}
            <VariantMediaStrip key={current?.sku ?? ""} media={shownMedia(product.variants, current?.sku ?? null)} label={`${product.name}, ${title ?? ""}`} />

            {current ? (
              <div className="viewer-unit">
                <p className="viewer-name" aria-live="polite">
                  {title}
                </p>
                {color ? (
                  <p className="viewer-unit-color">
                    {swatch ? <span aria-hidden="true" style={{ background: swatch }} /> : null}
                    {color}
                  </p>
                ) : null}
                <p className="viewer-text">{variantLine(current, product.category.kind)}</p>
                <p className="viewer-unit-price">{formatPrice(current.price)}</p>
                {condition === "new" ? <p className="viewer-text">{current.stock} en stock</p> : null}
                {deck.length > 1 && deck.length <= MAX_BARS ? (
                  <div className="viewer-bars">
                    {deck.map((one, index) => (
                      <button
                        key={one.sku}
                        type="button"
                        aria-label={variantTitle(condition, index, deck.length)}
                        aria-current={index === view.index ? "true" : undefined}
                        onClick={() => (index === view.index ? undefined : show(condition, index, index > view.index ? 1 : -1))}
                      />
                    ))}
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="viewer-unit">
                <span className="viewer-badge">Pas disponible en {CONDITION_LABELS[condition].toLowerCase()} pour le moment</span>
              </div>
            )}
          </div>

          <div className="viewer-info">
            {current ? (
              // `key` : changer de variante repart d'une fiche neuve (quantité, défilement).
              <div key={current.sku} className="viewer-offers">
                {condition === "new" ? (
                  <NewCard variant={current} palette={palette} specs={specs} />
                ) : (
                  <RefurbishedCard variant={current} kind={product.category.kind} palette={palette} specs={specs} />
                )}
              </div>
            ) : null}
          </div>
        </div>
      </section>
      <ProductFacts product={product} withFixedOptions={condition === "new"} withSpecs={current === undefined} />
    </>
  );
}
