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

// La géométrie de la barre, en pixels (02/12, plus grande et plus marquée, comme la maquette). PAD est la marge de chaque côté
// (le même padding-inline que .bottom-nav__bar dans components.css) : petite, pour que les icônes soient bien écartées (67 px
// d'une icône à l'autre sur un écran de 390 px). Plus petite encore, la barre n'entourerait plus le disque au premier et au
// dernier bouton (un mince rebord à 24 px). Le disque fait 60 px et son centre est 10 px sous le bord du haut (`depth`, le
// même décalage que .bottom-nav__orb) : il est posé dans un creux au lieu d'être à moitié dehors. L'encoche (37 px de rayon)
// laisse 7 px autour de lui, ses épaules font 22 px au milieu de la barre ; au premier et au dernier bouton, l'épaule puis le
// coin de ce côté se resserrent seuls (notchPath), pour ne jamais faire d'angle vif.
const PAD = 28;
const NOTCH = { radius: 37, depth: 10, fillet: 22, corner: 24 };

// Le ressort qui déplace le disque et l'encoche. Amorti « critique » : il arrive sur sa cible sans la dépasser ni vibrer
// (l'ancienne courbe à rebond dépassait puis revenait, et repartait de zéro à chaque changement de bouton : ça tremblait).
// Un ressort garde sa vitesse quand la cible change en cours de route, donc passer d'un bouton à l'autre reste fluide.
const STIFFNESS = 380;
const DAMPING = 2 * Math.sqrt(STIFFNESS);
// En dessous de ces écarts, on pose le tracé sur sa cible et on arrête de calculer.
const REST_DISTANCE = 0.05;
const REST_SPEED = 0.5;

// Les couleurs de `--neon-edge`, la lumière des cartes.
const EDGE_LIGHT = { blue: "#3358ff", red: "#ff2e4d" };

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
  labels = false,
  decor = false,
  prefetch,
}: {
  entries: NotchEntry[];
  ariaLabel: string;
  className?: string;
  // Le nom écrit sous chaque icône (la barre du site, 02/12). Le back-office garde les icônes seules.
  labels?: boolean;
  // Les traits néon et leur lueur, au back-office seulement (retirés du site le 31/12, demande de Mehdi).
  decor?: boolean;
  // Charger les pages en entier avant le clic (13/12, back-office seulement : ses pages dépendent du cookie, et Next ne précharge
  // pas entièrement une page dynamique sans le demander). Absent : le comportement habituel de Next.
  prefetch?: boolean;
}) {
  const pathname = usePathname();
  const count = entries.length;
  const [hover, setHover] = useState<number | null>(null);
  const [chosen, setChosen] = useState<{ index: number; pathname: string } | null>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const barRef = useRef<HTMLUListElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const outlineRef = useRef<SVGPathElement>(null);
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
      const d = notchPath({ width: current.width, height: current.height, cx, open, ...NOTCH });
      pathRef.current?.setAttribute("d", d);
      // Le liseré bleu : le même tracé, mais ouvert (sans le « Z » final), donc sans le bord du bas qui touche l'écran.
      outlineRef.current?.setAttribute("d", d.replace(/ Z$/, ""));
      if (orbRef.current) orbRef.current.style.transform = `translateX(${cx}px)`;
    }

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Premier dessin, ou mouvement réduit : on pose tout de suite, sans glisser depuis nulle part.
    if (!drawn.current || reduced) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
      drawn.current = { ...goal.current, vx: 0, vo: 0 };
      // Au repos, le disque est calé sur un pixel entier : à cheval sur deux pixels, son bord paraît flou sur téléphone.
      draw(Math.round(goal.current.cx), goal.current.open);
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
        // Arrivé : calé sur un pixel entier (pendant le mouvement, la position reste exacte, sinon il avancerait par saccades).
        draw(Math.round(goalX), goalOpen);
        frameRef.current = 0;
        return;
      }
      // L'ouverture reste entre 0 et 1 : un trou de rayon négatif n'aurait pas de sens.
      draw(state.cx, Math.min(Math.max(state.open, 0), 1));
      frameRef.current = requestAnimationFrame(step);
    }
    frameRef.current = requestAnimationFrame(step);
  }, [target, size, count]);

  // Le disque et l'icône choisie flottent ensemble : une animation commence quand son élément la reçoit, l'icône serait
  // donc à contretemps. On leur donne à toutes le même départ, celui de la page.
  useEffect(() => {
    barRef.current?.getAnimations({ subtree: true }).forEach((animation) => {
      if ("animationName" in animation && animation.animationName === "bottom-nav-float") animation.startTime = 0;
    });
  }, [target]);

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
      data-restart
      aria-label={ariaLabel}
      className={`bottom-nav lg:hidden ${labels ? "bottom-nav--labels" : ""} ${className}`}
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
            <defs>
              {/* Le fond : exactement celui des conteneurs du site (--panel-bg, colors.css), un dégradé en diagonale. */}
              <linearGradient id="notch-nav-fill" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" style={{ stopColor: "var(--panel-1)" }} />
                <stop offset="0.58" style={{ stopColor: "var(--panel-2)" }} />
                <stop offset="1" style={{ stopColor: "var(--panel-3)" }} />
              </linearGradient>
              {/* Le liseré : le cadre des conteneurs (.card, components.css), du bleu à gauche au rouge à droite. */}
              <linearGradient id="notch-nav-edge" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" style={{ stopColor: "var(--brand-blue)", stopOpacity: 0.75 }} />
                <stop offset="0.18" style={{ stopColor: "var(--brand-blue)", stopOpacity: 0.75 }} />
                <stop offset="0.4" style={{ stopColor: "var(--brand-violet)", stopOpacity: 0.75 }} />
                <stop offset="0.62" style={{ stopColor: "var(--brand-pink)", stopOpacity: 0.76 }} />
                <stop offset="0.82" style={{ stopColor: "var(--brand-red)", stopOpacity: 0.76 }} />
                <stop offset="1" style={{ stopColor: "var(--brand-red)", stopOpacity: 0.76 }} />
              </linearGradient>
              <clipPath id="notch-nav-clip">
                <use href="#notch-nav-shape" />
              </clipPath>
            </defs>
            <path ref={pathRef} id="notch-nav-shape" className="bottom-nav__fill" />
            {/* Le décor des blocs du back-office : lueur et traits néon bleus à gauche, rouges à droite, découpés à la forme
                de la barre (l'encoche reste vide). */}
            {decor ? (
              <>
                <radialGradient id="notch-nav-red">
                  <stop offset="0" style={{ stopColor: "var(--brand-red)", stopOpacity: 0.35 }} />
                  <stop offset="1" style={{ stopColor: "var(--brand-red)", stopOpacity: 0 }} />
                </radialGradient>
                <radialGradient id="notch-nav-blue">
                  <stop offset="0" style={{ stopColor: "var(--brand-blue)", stopOpacity: 0.45 }} />
                  <stop offset="1" style={{ stopColor: "var(--brand-blue)", stopOpacity: 0 }} />
                </radialGradient>
                <g clipPath="url(#notch-nav-clip)" className="bottom-nav__decor">
                  <ellipse cx="0" cy="0" rx="140" ry="90" fill="url(#notch-nav-blue)" />
                  <ellipse cx="100%" cy="100%" rx="140" ry="90" fill="url(#notch-nav-red)" />
                  <path className="bottom-nav__neon-blue" d="M-4 30 26 0 M-4 56 22 30 V14 L38 -2" />
                  {/* À 68 px du haut (la hauteur des boutons) et assez loin du coin : une fois la barre au ras de l'écran, le coin arrondi
                      de l'iPhone cachait le trait du bas (31/12, remarque de Mehdi). Dans une zone sûre, les traits continuent. */}
                  <svg x="100%" y="68" overflow="visible">
                    <path className="bottom-nav__neon-red" d="M4 -45 -42 -4 -92 40 M4 -68 -30 -37 V-20 L-98 40" />
                  </svg>
                </g>
              </>
            ) : (
              // La lumière des cartes sur les bords, à l'intérieur (31/12, demande de Mehdi) : les mêmes intensités que `--neon-edge`
              // (components.css), découpées à la forme de la barre, dont les coins se resserrent près du disque.
              <g clipPath="url(#notch-nav-clip)">
                {(["blue", "red"] as const).map((side) => (
                  <g key={side}>
                    <linearGradient id={`notch-nav-light-${side}`} x1={side === "blue" ? 0 : 1} x2={side === "blue" ? 1 : 0}>
                      <stop offset="0" stopColor={EDGE_LIGHT[side]} stopOpacity="0.25" />
                      <stop offset="0.3" stopColor={EDGE_LIGHT[side]} stopOpacity="0.11" />
                      <stop offset="0.6" stopColor={EDGE_LIGHT[side]} stopOpacity="0.04" />
                      <stop offset="1" stopColor={EDGE_LIGHT[side]} stopOpacity="0" />
                    </linearGradient>
                    <rect x={side === "blue" ? 0 : (size?.width ?? 0) - 16} width="16" height="100%" fill={`url(#notch-nav-light-${side})`} />
                  </g>
                ))}
              </g>
            )}
            <path ref={outlineRef} className="bottom-nav__outline" />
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
                <Icon size={26} />
                {entry.badge}
              </span>
              {/* Le texte visible est caché aux lecteurs d'écran : ils lisent le nom complet ci-dessous, une seule fois. */}
              {labels ? (
                <span aria-hidden="true" className="bottom-nav__label">
                  {entry.label}
                </span>
              ) : null}
              <span className="sr-only">{entry.srLabel ?? entry.label}</span>
            </>
          );
          return (
            <li key={entry.key} className="contents">
              {entry.href !== undefined ? (
                <Link
                  prefetch={prefetch}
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
