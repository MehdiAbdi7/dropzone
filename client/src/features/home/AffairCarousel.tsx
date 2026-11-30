"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { ArrowRightIcon } from "@/components/ui/icons";
import ProductImage from "@/components/ui/ProductImage";
import type { Palette } from "@/config/colors";
import RefurbishedCard from "@/features/shop/RefurbishedCard";
import { colorHref } from "@/features/shop/colors";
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

// Le défilement automatique : une occasion toutes les 8 secondes. Il s'arrête dès qu'on survole ou touche le carrousel, ou qu'une
// flèche a le clavier, et il n'existe pas du tout si la personne a demandé moins d'animations.
const AUTOPLAY_MS = 8000;

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const readReducedMotion = () => window.matchMedia(REDUCED_MOTION).matches;
function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export default function AffairCarousel({ slides, palette }: { slides: AffairSlideData[]; palette: Palette }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  // « Moins d'animations » : lu dans le navigateur avec useSyncExternalStore (un abonnement à une source qui change hors de React).
  // Côté serveur, la valeur est « oui » : pas de défilement automatique tant que la page n'est pas affichée.
  const reduceMotion = useSyncExternalStore(subscribeReducedMotion, readReducedMotion, () => true);
  const total = slides.length;

  // Le minuteur repart à zéro à chaque changement de diapositive (même par un clic) : on ne saute jamais une occasion qu'on vient d'ouvrir.
  useEffect(() => {
    if (paused || reduceMotion || total < 2) return;
    const timer = window.setTimeout(() => setIndex((current) => (current + 1) % total), AUTOPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [index, paused, reduceMotion, total]);

  const go = (step: number) => setIndex((current) => (current + step + total) % total);
  const slide = slides[index];
  if (!slide) return null;

  const arrow =
    "icon-btn border border-line bg-surface/95 shadow-sm backdrop-blur transition-[transform,border-color,background-color,color] hover:scale-105 hover:border-blue-ink hover:text-blue-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-ink";
  const color = slide.unit.options.Couleur;
  const href = color ? colorHref(slide.slug, color, "occasion") : `/produits/${slide.slug}`;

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
      <div key={slide.key} className="affair-slide grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-center" aria-live={paused ? "polite" : "off"}>
        <Link href={href} className="group relative block aspect-[4/3] overflow-hidden rounded-[var(--radius-block)] border border-line bg-surface lg:aspect-auto lg:h-[28rem]" tabIndex={-1} aria-hidden="true">
          <span aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(60%_55%_at_50%_55%,rgb(61_75_255/0.22),transparent_70%)]" />
          <span className="absolute inset-6 block transition-transform duration-300 group-hover:scale-[1.03]">
            <ProductImage src={slide.photo} alt="" sizes="(min-width: 1024px) 560px, 90vw" />
          </span>
        </Link>
        <div className="space-y-3">
          <p className="text-sm text-ink-muted">
            En stock en ce moment :{" "}
            <Link href={`/produits/${slide.slug}`} className="font-semibold text-ink underline">
              {slide.name} d&apos;occasion
            </Link>
          </p>
          <RefurbishedCard
            variant={slide.unit}
            kind={slide.kind}
            palette={palette}
            action={
              <Link href={href} className="btn btn-primary w-full">
                {slide.count > 1 ? `Comparer les ${slide.count} appareils disponibles` : "Voir l'appareil"}
              </Link>
            }
          />
        </div>
      </div>

      {total > 1 ? (
        <Controls total={total} index={index} onGo={setIndex} onStep={go} arrowClass={arrow} />
      ) : null}
    </div>
  );
}

// Les flèches et les points, sous la diapositive. Chaque point est un bouton : on saute directement à une occasion.
function Controls({ total, index, onGo, onStep, arrowClass }: { total: number; index: number; onGo: (index: number) => void; onStep: (step: number) => void; arrowClass: string }): ReactNode {
  return (
    <div className="flex items-center justify-center gap-4">
      <button type="button" aria-label="Occasion précédente" className={arrowClass} onClick={() => onStep(-1)}>
        <ArrowRightIcon size={18} className="rotate-180" />
      </button>
      <div role="group" aria-label="Choisir une occasion" className="flex items-center gap-2">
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
      <button type="button" aria-label="Occasion suivante" className={arrowClass} onClick={() => onStep(1)}>
        <ArrowRightIcon size={18} />
      </button>
    </div>
  );
}
