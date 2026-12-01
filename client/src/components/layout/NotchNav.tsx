"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from "react";
import { notchPath } from "./notchPath";

// Un bouton de la barre : un lien (`href`) ou une action (`onClick`, sans changement de page).
export type NotchEntry = {
  key: string;
  label: string;
  icon: ComponentType<{ size?: number }>;
  href?: string;
  onClick?: () => void;
  // La page affichée est celle de ce bouton : le disque s'y place au repos.
  active?: boolean;
  // Une pastille au coin de l'icône (nombre d'articles, livraisons à confirmer…).
  badge?: ReactNode;
  // Le texte pour les lecteurs d'écran si ce n'est pas `label` (« Panier, 2 articles »).
  srLabel?: string;
};

// La géométrie de la barre, en pixels. PAD est la marge de chaque côté (le même padding-inline que .bottom-nav__bar dans
// components.css) : les boutons se partagent le reste, et l'encoche ne touche jamais les coins arrondis. Le rayon de
// l'encoche (36,5 px) laisse 8,5 px autour du disque de 56 px.
const PAD = 36;
const NOTCH = { radius: 36.5, fillet: 12, corner: 20 };
const DURATION_MS = 480;

// Le centre du bouton `index` pour une barre de cette largeur et ce nombre de boutons.
const columnCenter = (index: number, width: number, count: number) => PAD + ((index + 0.5) * (width - 2 * PAD)) / count;

// La même courbe que le rebond des icônes (cubic-bezier(0.34, 1.35, 0.5, 1)) : elle dépasse un peu, puis revient.
function ease(progress: number): number {
  const c1 = 1.1;
  const c3 = c1 + 1;
  return 1 + c3 * (progress - 1) ** 3 + c1 * (progress - 1) ** 2;
}

// La barre du bas des téléphones, celle du site et celle du back-office (01/12). Un disque bleu glisse de bouton en bouton
// dans une encoche du bord du haut : il se place sous la page en cours, suit la souris (ou le doigt) sur un autre bouton,
// reste sur le bouton touché jusqu'à l'arrivée de la nouvelle page, et revient à la page en cours quand on s'en va. Le fond
// est un tracé SVG (notchPath) recalculé à chaque image de l'animation : des bords nets à toutes les densités d'écran.
//
// Deux états distincts, pour que le disque ne saute jamais :
// - `hover` : le bouton sous la souris ou le doigt, effacé quand il s'en va ;
// - `chosen` : le bouton cliqué (un lien), gardé jusqu'à ce que l'adresse change. Sans lui, le disque revenait sur l'ancienne
//   page dès que le doigt se levait, puis repartait quand la nouvelle page arrivait.
export default function NotchNav({
  entries,
  ariaLabel,
  className = "",
}: {
  entries: NotchEntry[];
  ariaLabel: string;
  className?: string;
}) {
  const pathname = usePathname();
  const count = entries.length;
  const [hover, setHover] = useState<number | null>(null);
  const [chosen, setChosen] = useState<{ index: number; pathname: string } | null>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const barRef = useRef<HTMLUListElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const orbRef = useRef<HTMLLIElement>(null);
  // Où en est le tracé : le centre de l'encoche et son ouverture (0 à 1). Nul tant que rien n'a été dessiné.
  const drawn = useRef<{ cx: number; open: number } | null>(null);

  const activeIndex = entries.findIndex((entry) => entry.active);
  const chosenIndex = chosen && chosen.pathname === pathname ? chosen.index : null;
  // Sans page en cours (mentions légales…) l'encoche reste fermée tant qu'on ne survole rien.
  const target = hover ?? chosenIndex ?? activeIndex;

  // La taille de la barre (sa hauteur comprend la zone sûre de l'écran), suivie quand l'écran tourne.
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const measure = () => setSize({ width: bar.offsetWidth, height: bar.offsetHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    return () => observer.disconnect();
  }, [count]);

  // Le dessin : à chaque changement de bouton, l'encoche et le disque glissent ensemble vers la nouvelle colonne.
  useEffect(() => {
    if (!size) return;
    const { width, height } = size;
    const goal = { cx: columnCenter(Math.max(target, 0), width, count), open: target < 0 ? 0 : 1 };
    function draw(cx: number, open: number) {
      drawn.current = { cx, open };
      pathRef.current?.setAttribute("d", notchPath({ width, height, cx, open, ...NOTCH }));
      if (orbRef.current) orbRef.current.style.transform = `translateX(${cx}px)`;
    }
    const from = drawn.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Premier dessin, ou mouvement réduit : on pose tout de suite, sans glisser depuis nulle part.
    if (!from || reduced) {
      draw(goal.cx, goal.open);
      return;
    }
    let frame = 0;
    const start = performance.now();
    function step(now: number) {
      const progress = Math.min((now - start) / DURATION_MS, 1);
      const eased = ease(progress);
      draw(from!.cx + (goal.cx - from!.cx) * eased, from!.open + (goal.open - from!.open) * eased);
      if (progress < 1) frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, size, count]);

  return (
    <nav
      aria-label={ariaLabel}
      className={`bottom-nav lg:hidden ${className}`}
      // Peu de boutons (3 pour le responsable) : la barre se resserre au lieu de s'étirer sur tout l'écran.
      style={{ maxWidth: `min(40rem, ${count * 5.25 + 4.5}rem)` }}
    >
      <ul
        ref={barRef}
        className="bottom-nav__bar"
        style={{ "--cols": count } as CSSProperties}
        onPointerLeave={() => setHover(null)}
      >
        {/* Le fond de la barre, percé de l'encoche : le tracé est posé par l'effet ci-dessus. */}
        <li aria-hidden="true" className="contents">
          <svg className="bottom-nav__bg" viewBox={`0 0 ${size?.width ?? 0} ${size?.height ?? 0}`}>
            <path ref={pathRef} />
          </svg>
        </li>
        <li ref={orbRef} aria-hidden="true" className="bottom-nav__slider" data-hidden={target < 0}>
          <span className="bottom-nav__orb" />
        </li>
        {entries.map((entry, index) => {
          const Icon = entry.icon;
          const shared = {
            "data-on": index === target,
            className: "bottom-nav__item",
            onPointerEnter: () => setHover(index),
            onFocus: () => setHover(index),
            onBlur: () => setHover(null),
          };
          const content = (
            <>
              <span className="bottom-nav__icon">
                <Icon size={24} />
                {entry.badge}
              </span>
              {/* Pas de texte visible (comme la maquette) : le nom reste pour les lecteurs d'écran. */}
              <span className="sr-only">{entry.srLabel ?? entry.label}</span>
            </>
          );
          return (
            <li key={entry.key} className="contents">
              {entry.href !== undefined ? (
                <Link
                  href={entry.href}
                  aria-current={entry.active ? "page" : undefined}
                  onClick={() => setChosen({ index, pathname })}
                  {...shared}
                >
                  {content}
                </Link>
              ) : (
                // Une action (panneau « Plus ») ne change pas de page : le disque ne reste pas sur elle.
                <button
                  type="button"
                  aria-current={entry.active ? "true" : undefined}
                  onClick={entry.onClick}
                  {...shared}
                >
                  {content}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
