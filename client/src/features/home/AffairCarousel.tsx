"use client";

import Link from "next/link";
import {
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { ArrowRightIcon } from "@/components/ui/icons";
import ProductImage from "@/components/ui/ProductImage";
import StandPhoto from "@/components/ui/StandPhoto";
import NeonLines from "@/features/home/NeonLines";
import { formatPrice } from "@/lib/format";
import BatteryGauge from "@/features/products/BatteryGauge";
import type { Palette } from "@/config/colors";
import DeviceDiagram from "@/features/shop/DeviceDiagram";
import GradeBadge from "@/features/shop/GradeBadge";
import RefurbishedCard from "@/features/shop/RefurbishedCard";
import { useSwipe } from "@/features/shop/useSwipe";
import { colorHref } from "@/features/shop/colors";
import { diagramKindOf } from "@/features/shop/diagramShapes";
import { zonesOf } from "@/features/shop/diagramZones";
import { slideFacts, type SlideFact } from "./showcase";
import type { ProductKind, Variant } from "@/types/api";

// Une diapositive : tout ce que le serveur a déjà choisi (la photo, le lien, l'exemplaire). Des données simples, pour
// passer du composant serveur (HomeSections) au composant client.
export type AffairSlideData = {
  key: string;
  name: string;
  slug: string;
  kind: ProductKind;
  photo: string | null;
  unit: Variant;
  // Combien d'appareils d'occasion de ce modèle sont en stock : « Comparer les 3 appareils disponibles ».
  count: number;
};

// Le défilement automatique : une occasion toutes les 12 secondes. Il s'arrête dès qu'on survole ou touche le carrousel, ou qu'une
// flèche a le clavier, et il n'existe pas du tout si la personne a demandé moins d'animations.
const AUTOPLAY_MS = 12000;

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const readReducedMotion = () => window.matchMedia(REDUCED_MOTION).matches;
function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export default function AffairCarousel({
  slides,
  palette,
}: {
  slides: AffairSlideData[];
  palette: Palette;
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  // « Moins d'animations » : lu dans le navigateur avec useSyncExternalStore (un abonnement à une source qui change hors de React).
  // Côté serveur, la valeur est « oui » : pas de défilement automatique tant que la page n'est pas affichée.
  const reduceMotion = useSyncExternalStore(
    subscribeReducedMotion,
    readReducedMotion,
    () => true,
  );
  const total = slides.length;

  // Le minuteur repart à zéro à chaque changement de diapositive (même par un clic) : on ne saute jamais une occasion qu'on vient d'ouvrir.
  useEffect(() => {
    if (paused || reduceMotion || total < 2) return;
    const timer = window.setTimeout(
      () => setIndex((current) => (current + 1) % total),
      AUTOPLAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [index, paused, reduceMotion, total]);

  const go = (step: number) =>
    setIndex((current) => (current + step + total) % total);
  // Glisser au doigt change d'occasion, comme sur les visionneuses ; le défilement vertical de la page reste libre.
  const startSwipe = useSwipe(go);
  const slide = slides[index];
  if (!slide) return null;

  const arrow =
    "icon-btn border border-line bg-surface/95 shadow-sm backdrop-blur transition-[transform,border-color,background-color,color] hover:scale-105 hover:border-blue-ink hover:text-blue-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-ink";
  const color = slide.unit.options.Couleur;
  const href = color
    ? colorHref(slide.slug, color, "occasion")
    : `/produits/${slide.slug}`;

  return (
    <div
      role="region"
      aria-roledescription="carrousel"
      aria-label="Occasions en stock"
      className="space-y-4"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {/* `key` : changer de diapositive recrée le bloc, donc l'animation d'entrée repart. */}
      <div
        key={slide.key}
        className="affair-slide [touch-action:pan-y_pinch-zoom]"
        onPointerDown={startSwipe}
        aria-live={paused ? "polite" : "off"}
      >
        {/* Téléphone et tablette : une carte compacte, l'essentiel seulement (la fiche complète est un clic plus loin). */}
        <div className="lg:hidden">
          <CompactSlide slide={slide} href={href} />
        </div>
        {/* Ordinateur : la photo et la fiche complète, côte à côte. */}
        <div className="grid gap-6 max-lg:hidden lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-center">
          <Link
            href={href}
            className="group relative block aspect-[4/3] overflow-hidden rounded-[var(--radius-block)] border border-line bg-surface lg:aspect-auto lg:h-[28.5rem]"
            tabIndex={-1}
            aria-hidden="true"
          >
            <div className="absolute inset-6 transition-transform duration-300 group-hover:scale-[1.03]">
              <SlidePhoto photo={slide.photo} neonId="affaire" sizes="(min-width: 1024px) 560px, 90vw" />
            </div>
          </Link>
          <div className="space-y-3">
            <p className="text-sm text-ink-muted">
              En stock en ce moment :{" "}
              <Link
                href={`/produits/${slide.slug}`}
                className="font-semibold text-ink underline"
              >
                {slide.name} d&apos;occasion
              </Link>
            </p>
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
// les mêmes néons que sur la fiche produit. `neonId` : les deux mises en page sont dans la page, leurs dégradés ne
// doivent pas porter le même nom.
function SlidePhoto({ photo, neonId, sizes }: { photo: string | null; neonId: string; sizes: string }): ReactNode {
  const neon = (
    <div className="viewer-neon">
      <NeonLines id={neonId} halo />
    </div>
  );
  return <StandPhoto src={photo} alt="" sizes={sizes} backdrop={neon} fallback={<ProductImage src={null} alt="" sizes={sizes} />} />;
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
        <ArrowRightIcon size={18} className="rotate-180" />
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
        <ArrowRightIcon size={18} />
      </button>
    </div>
  );
}

// La carte du téléphone (30/11, remarque de Mehdi : « trop grand » sur téléphone) : la photo, le nom, la note, le prix, la batterie, une
// ligne d'état et le bouton. Une soixantaine de lignes d'écran de moins que la fiche complète, qui reste sur la page de l'appareil.
function CompactSlide({
  slide,
  href,
}: {
  slide: AffairSlideData;
  href: string;
}): ReactNode {
  const { unit } = slide;
  const zones = zonesOf(unit, slide.kind);
  return (
    <article className="card neon-deco space-y-3 overflow-hidden p-4">
      {/* La photo et le schéma (03/12, idée de Mehdi) : on voit où est le défaut ou la pièce changée sans ouvrir la fiche. La
          liste plus bas, avec les mêmes repères, lui sert de légende. Sur téléphone, la colonne de la photo est la plus large
          (19/12, « les néons ne sont pas propres ») : l'un sous l'autre, la carte était trop longue. */}
      <div className="grid grid-cols-[1.45fr_1fr] items-center gap-2 sm:grid-cols-2 sm:gap-3">
        <Link
          href={href}
          tabIndex={-1}
          aria-hidden="true"
          className="affair-compact relative block h-44 sm:h-56"
        >
          <SlidePhoto photo={slide.photo} neonId="affaire-compacte" sizes="(min-width: 640px) 360px, 55vw" />
        </Link>
        {/* Largeur fixe (18/12, remarque de Mehdi : « les téléphones du détail sont plus grands que le téléphone réel, c'est faux ») :
            le schéma remplissait toute sa colonne et ses deux téléphones étaient environ 1,5 fois plus hauts que celui de la photo.
            À 10 rem, ils ont la taille du vrai téléphone à côté. */}
        <div className="mx-auto w-full max-w-40">
          <DeviceDiagram
            kind={diagramKindOf(slide.kind)}
            replaced={zones.replaced}
            defects={zones.defects}
            replacedDots={zones.replacedDots}
            defectDots={zones.defectDots}
          />
        </div>
      </div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-base font-bold leading-snug">
            {slide.name}
          </h3>
          <p className="text-sm text-ink-muted">
            {[unit.options.Couleur, unit.options.Stockage]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        {typeof unit.grade === "number" ? (
          <GradeBadge grade={unit.grade} />
        ) : null}
      </div>
      {typeof unit.batteryHealth === "number" ? (
        <BatteryGauge value={unit.batteryHealth} />
      ) : null}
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
      className={`inline-block size-3 shrink-0 rounded-full ${tone === "defect" ? "bg-amber" : "bg-red"}`}
    />
  );
}
