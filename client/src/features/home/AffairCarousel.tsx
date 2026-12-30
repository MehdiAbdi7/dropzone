"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import BrandName from "@/components/ui/BrandName";
import DealBand from "@/components/ui/DealBand";
import { ChevronRightIcon } from "@/components/ui/icons";
import ProductImage from "@/components/ui/ProductImage";
import StandPhoto from "@/components/ui/StandPhoto";
import { formatPrice } from "@/lib/format";
import BatteryGauge from "@/features/products/BatteryGauge";
import { withoutBrand } from "@/config/brandLogos";
import { CONDITION_LABELS } from "@/config/catalog";
import { type Palette, swatchOf } from "@/config/colors";
import DeviceDiagram from "@/features/shop/DeviceDiagram";
import GradeBadge from "@/features/shop/GradeBadge";
import RefurbishedCard from "@/features/shop/RefurbishedCard";
import Spray from "@/features/shop/Spray";
import { useSwipe } from "@/features/shop/useSwipe";
import { diagramKindOf } from "@/features/shop/diagramShapes";
import { zonesOf } from "@/features/shop/diagramZones";
import { deviceHref, modelHref } from "@/features/shop/links";
import { slideFacts, type SlideFact } from "./showcase";
import type { ProductKind, Variant } from "@/types/api";

// Une diapositive : tout ce que le serveur a déjà choisi (la photo, le lien, l'exemplaire). Des données simples, pour
// passer du composant serveur (HomeSections) au composant client.
export type AffairSlideData = {
  key: string;
  name: string;
  // Le fabricant (Apple, Samsung), pour son logo ; null sans marque.
  brand: string | null;
  slug: string;
  category: string;
  kind: ProductKind;
  photo: string | null;
  unit: Variant;
  // Combien d'occasions différentes de ce modèle sont en stock : « Comparer les 3 appareils disponibles ».
  count: number;
};

// Pas de défilement automatique (23/12, demande de Mehdi) : on change d'occasion avec les flèches, les points ou le doigt.
export default function AffairCarousel({
  slides,
  palette,
}: {
  slides: AffairSlideData[];
  palette: Palette;
}) {
  const [index, setIndex] = useState(0);
  const total = slides.length;

  const go = (step: number) =>
    setIndex((current) => (current + step + total) % total);
  // Glisser au doigt change d'occasion, comme sur les visionneuses ; le défilement vertical de la page reste libre.
  const startSwipe = useSwipe(go);
  const slide = slides[index];
  if (!slide) return null;

  const arrow =
    "icon-btn border border-line bg-surface/95 shadow-sm backdrop-blur transition-[transform,border-color,background-color,color] hover:scale-105 hover:border-blue-ink hover:text-blue-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-ink";
  const href = deviceHref(slide.slug, "refurbished", slide.unit.options.Couleur);
  const tint = swatchOf(slide.unit.options.Couleur ?? "", palette);

  return (
    <div
      role="region"
      aria-roledescription="carrousel"
      aria-label="Occasions en stock"
      className="space-y-4"
    >
      {/* `key` : changer de diapositive recrée le bloc, donc l'animation d'entrée repart. */}
      <div
        key={slide.key}
        className="affair-slide [touch-action:pan-y_pinch-zoom]"
        onPointerDown={startSwipe}
        aria-live="polite"
      >
        {/* Téléphone et tablette : une carte compacte, l'essentiel seulement (la fiche complète est un clic plus loin). */}
        <div className="lg:hidden">
          <CompactSlide slide={slide} href={href} tint={tint} />
        </div>
        {/* Ordinateur : la photo et la fiche complète, côte à côte. */}
        <div className="grid gap-6 max-lg:hidden lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          {/* Le nom et la couleur avec la photo (30/12, demande de Mehdi), et non plus au-dessus de la fiche. */}
          <div className="group flex min-h-[29.5rem] flex-col overflow-hidden rounded-[var(--radius-block)] border border-line bg-surface p-6">
            <div className="flex items-start justify-between gap-4">
              <SlideName slide={slide} />
              <ColorPill name={slide.unit.options.Couleur} tint={tint} />
            </div>
            <Link href={href} className="relative mt-4 block flex-1 transition-transform duration-300 group-hover:scale-[1.03]" tabIndex={-1} aria-hidden="true">
              <SlidePhoto photo={slide.photo} tint={tint} sizes="(min-width: 1024px) 560px, 90vw" />
            </Link>
            <OccasionBadge />
          </div>
          <RefurbishedCard
            variant={slide.unit}
            kind={slide.kind}
            palette={palette}
            roomy
            action={
              <Link href={href} className="btn btn-primary w-full">
                {slide.count > 1
                  ? `Comparer les ${slide.count} appareils disponibles`
                  : "Voir l'appareil"}
              </Link>
            }
          />
        </div>
      </div>

      {total > 1 ? (
        <Controls
          total={total}
          index={index}
          onGo={setIndex}
          onStep={go}
          arrowClass={arrow}
        />
      ) : null}
    </div>
  );
}

// La photo de l'occasion posée sur le socle (18/12) ; sans photo, le dessin de remplacement, sur le même socle. Derrière,
// sa couleur à la bombe, comme sur la fiche produit (30/12, demande de Mehdi : à la place des néons).
function SlidePhoto({ photo, tint, sizes }: { photo: string | null; tint: string | null; sizes: string }): ReactNode {
  return <StandPhoto src={photo} alt="" sizes={sizes} backdrop={<Spray tint={tint} />} fallback={<ProductImage src={null} alt="" sizes={sizes} />} />;
}

// La marque avec son vrai logo, puis le modèle en grand (30/12, demande de Mehdi). Le nom mène à la page du modèle.
function SlideName({ slide }: { slide: AffairSlideData }): ReactNode {
  return (
    <h3 className="min-w-0 font-display">
      <Link href={modelHref(slide.category, slide.slug)} className="block space-y-1.5 hover:text-blue-ink">
        {slide.brand ? (
          <span className="flex h-7 items-center text-base font-semibold text-ink-muted [--brand-size:1.5rem] lg:h-8 lg:text-lg lg:[--brand-size:1.85rem]">
            <BrandName name={slide.brand} />
          </span>
        ) : null}
        <span className="block text-2xl leading-tight font-extrabold tracking-tight text-balance lg:text-3xl">{slide.brand ? withoutBrand(slide.name, slide.brand) : slide.name}</span>
      </Link>
    </h3>
  );
}

// Sous le socle, l'étiquette rouge des cartes de la Boutique (30/12, demande de Mehdi).
function OccasionBadge(): ReactNode {
  return <span className="badge badge-refurb relative -mt-1 self-center lg:rounded-md lg:px-7 lg:py-0.5 lg:text-sm lg:font-extrabold lg:tracking-[0.16em] lg:uppercase lg:shadow-[0_4px_18px_-4px_var(--red)]">{CONDITION_LABELS.refurbished}</span>;
}

// La rondelle et le nom de la couleur. Rien pour un appareil sans couleur.
function ColorPill({ name, tint }: { name: string | undefined; tint: string | null }): ReactNode {
  if (!name) return null;
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2 px-3 py-1 text-sm font-semibold text-ink">
      {tint ? <span aria-hidden="true" className="size-3.5 shrink-0 rounded-full border border-black/20" style={{ background: tint }} /> : null}
      {name}
    </span>
  );
}

// Les flèches et les points, sous la diapositive. Chaque point est un bouton : on saute directement à une occasion.
function Controls({
  total,
  index,
  onGo,
  onStep,
  arrowClass,
}: {
  total: number;
  index: number;
  onGo: (index: number) => void;
  onStep: (step: number) => void;
  arrowClass: string;
}): ReactNode {
  return (
    <div className="flex items-center justify-center gap-4">
      <button
        type="button"
        aria-label="Occasion précédente"
        className={arrowClass}
        onClick={() => onStep(-1)}
      >
        <ChevronRightIcon size={32} className="rotate-180" />
      </button>
      <div
        role="group"
        aria-label="Choisir une occasion"
        className="flex items-center gap-2"
      >
        {Array.from({ length: total }, (_, position) => (
          <button
            key={position}
            type="button"
            aria-label={`Occasion ${position + 1} sur ${total}`}
            aria-current={position === index ? "true" : undefined}
            onClick={() => onGo(position)}
            className={`h-2.5 rounded-full transition-[width,background-color] duration-300 ${position === index ? "w-7 bg-blue-ink" : "w-2.5 bg-line hover:bg-ink-muted"}`}
          />
        ))}
      </div>
      <button
        type="button"
        aria-label="Occasion suivante"
        className={arrowClass}
        onClick={() => onStep(1)}
      >
        <ChevronRightIcon size={32} />
      </button>
    </div>
  );
}

// La carte du téléphone (30/11, remarque de Mehdi : « trop grand » sur téléphone) : la photo, le nom, la note, le prix, la batterie, une
// ligne d'état et le bouton. Une soixantaine de lignes d'écran de moins que la fiche complète, qui reste sur la page de l'appareil.
function CompactSlide({
  slide,
  href,
  tint,
}: {
  slide: AffairSlideData;
  href: string;
  tint: string | null;
}): ReactNode {
  const { unit } = slide;
  const zones = zonesOf(unit, slide.kind);
  return (
    <article className="card neon-deco space-y-3 overflow-hidden p-4">
      {/* La fiche du téléphone l'affiche comme celle de l'ordinateur (28/12, capture de Mehdi). */}
      {unit.featured ? <DealBand /> : null}
      {/* Le nom et la couleur au-dessus de la photo, comme sur ordinateur (30/12). */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 space-y-2.5">
          <SlideName slide={slide} />
          <p className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
            <ColorPill name={unit.options.Couleur} tint={tint} />
            {unit.options.Stockage}
          </p>
        </div>
        {typeof unit.grade === "number" ? <GradeBadge grade={unit.grade} /> : null}
      </div>
      {/* La photo et le schéma (03/12, idée de Mehdi) : on voit où est le défaut ou la pièce changée sans ouvrir la fiche. La
          liste plus bas, avec les mêmes repères, lui sert de légende. Sur téléphone, la colonne de la photo est la plus large
          (19/12, « les néons ne sont pas propres ») : l'un sous l'autre, la carte était trop longue. */}
      <div className="grid grid-cols-[1.45fr_1fr] items-start gap-2 sm:grid-cols-2 sm:gap-3">
        <div className="flex flex-col">
          <Link href={href} tabIndex={-1} aria-hidden="true" className="affair-compact relative block h-44 sm:h-56">
            <SlidePhoto photo={slide.photo} tint={tint} sizes="(min-width: 640px) 360px, 55vw" />
          </Link>
          <OccasionBadge />
        </div>
        {/* Largeur fixe (18/12, remarque de Mehdi : « les téléphones du détail sont plus grands que le téléphone réel, c'est faux ») :
            le schéma remplissait toute sa colonne et ses deux téléphones étaient environ 1,5 fois plus hauts que celui de la photo.
            À 10 rem, ils ont la taille du vrai téléphone à côté. */}
        <div className="mx-auto w-full max-w-40 pt-2">
          <DeviceDiagram
            kind={diagramKindOf(slide.kind)}
            replaced={zones.replaced}
            defects={zones.defects}
            replacedDots={zones.replacedDots}
            defectDots={zones.defectDots}
            intact={unit.replacedParts.length + unit.defects.length + unit.limitations.length === 0}
          />
        </div>
      </div>
      <ul className="space-y-1.5 text-sm">
        {slideFacts(unit).map((fact) => (
          <li
            key={`${fact.tone}-${fact.text}`}
            className="flex items-baseline gap-2"
          >
            <FactMark tone={fact.tone} />
            <span
              className={
                fact.tone === "limitation"
                  ? "font-semibold text-red"
                  : fact.tone === "clean"
                    ? "font-semibold"
                    : undefined
              }
            >
              {fact.text}
            </span>
          </li>
        ))}
      </ul>
      {typeof unit.batteryHealth === "number" ? (
        <BatteryGauge value={unit.batteryHealth} max={unit.batteryHealthMax} />
      ) : null}
      <Link href={href} className="btn btn-primary w-full">
        {slide.count > 1
          ? `${formatPrice(unit.price)} · ${slide.count} appareils`
          : `${formatPrice(unit.price)} · Voir l'appareil`}
      </Link>
    </article>
  );
}

// Le repère devant chaque ligne, le même que la légende du schéma de la fiche complète : un carré bleu pour une pièce changée,
// un point rouge pour un défaut ou une limitation. Rien devant « Aucune pièce changée, aucun défaut ».
function FactMark({ tone }: { tone: SlideFact["tone"] }): ReactNode {
  if (tone === "clean") return null;
  return tone === "part" ? (
    <span
      aria-hidden="true"
      className="inline-block size-3 shrink-0 rounded-sm border-2 border-blue bg-blue-soft"
    />
  ) : (
    <span
      aria-hidden="true"
      className={`inline-block size-3 shrink-0 rounded-full ${tone === "defect" ? "bg-gold" : "bg-red"}`}
    />
  );
}
