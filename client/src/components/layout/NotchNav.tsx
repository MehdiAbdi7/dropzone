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

// Le ressort qui déplace le disque et l'encoche. Amorti « critique » : il arrive sur sa cible sans la dépasser ni vibrer
// (l'ancienne courbe à rebond dépassait puis revenait, et repartait de zéro à chaque changement de bouton : ça tremblait).
// Un ressort garde sa vitesse quand la cible change en cours de route, donc passer d'un bouton à l'autre reste fluide.
const STIFFNESS = 380;
const DAMPING = 2 * Math.sqrt(STIFFNESS);
// En dessous de ces écarts, on pose le tracé sur sa cible et on arrête de calculer.
const REST_DISTANCE = 0.05;
const REST_SPEED = 0.5;

// Le centre du bouton `index` pour une barre de cette largeur et ce nombre de boutons.
const columnCenter = (index: number, width: number, count: number) => PAD + ((index + 0.5) * (width - 2 * PAD)) / count;

// La barre du bas des téléphones, celle du site et celle du back-office (01/12). Un disque bleu glisse de bouton en bouton
// dans une encoche du bord du haut : il se place sous la page en cours, suit la souris (ou le doigt) sur un autre bouton,
// reste sur le bouton touché jusqu'à l'arrivée de la nouvelle page, et revient à la page en cours quand on s'en va. Le fond
// est un tracé SVG (notchPath) recalculé à chaque image de l'animation : des bords nets à toutes les densités d'écran.
//
// Deux états distincts, pour que le disque ne saute jamais :
// - `hover` : le bouton sous la souris ou le doigt, effacé quand il s'en va ;
// - `chosen` : le lien touché, gardé jusqu'à ce que l'adresse change. Il est pris dès que le doigt se POSE (pointerdown), pas
//   au clic : sur téléphone, le navigateur envoie « le doigt quitte le bouton » (pointerleave) AVANT le clic, et entre les
//   deux le disque repartait vers l'ancienne page puis revenait, ce qui faisait vibrer la barre (02/12).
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
  // Où en est le tracé : le centre de l'encoche et son ouverture (0 à 1), avec leur vitesse. Nul tant que rien n'a été dessiné.
  const drawn = useRef<{ cx: number; vx: number; open: number; vo: number } | null>(null);
  // Où le ressort doit aller, et la taille de la barre pour dessiner : lus à chaque image, donc changer de cible ne
  // relance rien, le mouvement en cours continue vers la nouvelle cible.
  const goal = useRef({ cx: 0, open: 0 });
  const sizeRef = useRef<{ width: number; height: number } | null>(null);
  const frameRef = useRef(0);
  // Un doigt posé puis relevé ailleurs (ou un défilement) ne donne pas de clic : sans clic peu après, le lien n'est plus
  // retenu et le disque revient à la page en cours.
  const clicked = useRef(false);
  const releaseTimer = useRef<number | undefined>(undefined);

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

  // Le dessin : à chaque changement de bouton, la cible change et le ressort fait glisser l'encoche et le disque ensemble.
  useEffect(() => {
    if (!size) return;
    sizeRef.current = size;
    goal.current = { cx: columnCenter(Math.max(target, 0), size.width, count), open: target < 0 ? 0 : 1 };

    function draw(cx: number, open: number) {
      const current = sizeRef.current;
      if (!current) return;
      pathRef.current?.setAttribute("d", notchPath({ width: current.width, height: current.height, cx, open, ...NOTCH }));
      if (orbRef.current) orbRef.current.style.transform = `translateX(${cx}px)`;
    }

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Premier dessin, ou mouvement réduit : on pose tout de suite, sans glisser depuis nulle part.
    if (!drawn.current || reduced) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
      drawn.current = { ...goal.current, vx: 0, vo: 0 };
      draw(goal.current.cx, goal.current.open);
      return;
    }
    // Un mouvement est déjà en cours : il lit la nouvelle cible à sa prochaine image, rien à relancer.
    if (frameRef.current) return;

    let last = performance.now();
    function step(now: number) {
      const state = drawn.current;
      if (!state) return;
      // Pas de temps plafonné : un onglet resté en arrière-plan ne fait pas sauter le disque à son retour.
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      const { cx: goalX, open: goalOpen } = goal.current;
      state.vx += (STIFFNESS * (goalX - state.cx) - DAMPING * state.vx) * dt;
      state.cx += state.vx * dt;
      state.vo += (STIFFNESS * (goalOpen - state.open) - DAMPING * state.vo) * dt;
      state.open += state.vo * dt;
      const settled =
        Math.abs(goalX - state.cx) < REST_DISTANCE &&
        Math.abs(state.vx) < REST_SPEED &&
        Math.abs(goalOpen - state.open) < 0.002 &&
        Math.abs(state.vo) < 0.02;
      if (settled) {
        Object.assign(state, { cx: goalX, vx: 0, open: goalOpen, vo: 0 });
        draw(goalX, goalOpen);
        frameRef.current = 0;
        return;
      }
      // L'ouverture reste entre 0 et 1 : un trou de rayon négatif n'aurait pas de sens.
      draw(state.cx, Math.min(Math.max(state.open, 0), 1));
      frameRef.current = requestAnimationFrame(step);
    }
    frameRef.current = requestAnimationFrame(step);
  }, [target, size, count]);

  // La barre disparaît (autre page, autre rôle) : on arrête le calcul.
  useEffect(
    () => () => {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
      window.clearTimeout(releaseTimer.current);
    },
    [],
  );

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
                  onPointerDown={() => {
                    window.clearTimeout(releaseTimer.current);
                    clicked.current = false;
                    setChosen({ index, pathname });
                  }}
                  onPointerUp={() => {
                    releaseTimer.current = window.setTimeout(() => {
                      if (!clicked.current) setChosen(null);
                    }, 700);
                  }}
                  onPointerCancel={() => setChosen(null)}
                  // Le clic confirme le choix (et le fait seul au clavier, sans pointeur).
                  onClick={() => {
                    clicked.current = true;
                    setChosen({ index, pathname });
                  }}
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
