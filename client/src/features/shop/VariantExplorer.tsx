"use client";

import Image from "next/image";
import { type CSSProperties, type KeyboardEvent, useState } from "react";
import { CONDITION_LABELS } from "@/config/catalog";
import { type Palette, swatchOf } from "@/config/colors";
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
            {/* La couleur est posée à côté du PC (06/12, « la couleur à côté du PC ») ; sur ordinateur la fiche la donne déjà. */}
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

            <VariantMediaStrip key={current?.sku ?? ""} media={shownMedia(product.variants, current?.sku ?? null)} label={`${product.name}, ${title ?? ""}`} placeholder />
          </div>

          <div className="viewer-info">
            {/* Le changement de variante est au-dessus de la fiche qu'il change (06/12, « au bon endroit ») : des flèches de
                part et d'autre de « Variante 2 sur 3 », dans un cadre à décor comme les autres cartes. */}
            {current && deck.length > 1 ? (
              <div className="viewer-switcher neon-deco" role="group" aria-label="Changer de variante">
                <button type="button" aria-label="Variante précédente" onClick={() => go(-1)}>
                  ‹
                </button>
                {/* `key` : le texte repart d'une petite animation à chaque changement, pour qu'on voie que la variante a changé. */}
                <span key={view.index} aria-hidden="true">
                  Variante {view.index + 1} sur {deck.length}
                </span>
                <button type="button" aria-label="Variante suivante" onClick={() => go(1)}>
                  ›
                </button>
              </div>
            ) : null}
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
