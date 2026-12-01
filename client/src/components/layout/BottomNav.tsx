"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ComponentType } from "react";
import { CartIcon, HomeIcon, RouteIcon, StoreIcon, UserIcon } from "@/components/ui/icons";
import { openCart } from "@/features/cart/cartSlice";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { useHydrated } from "@/lib/useHydrated";
import { BOTTOM_NAV, type BottomNavKey, activeBottomKey } from "./navigation";
import { notchPath } from "./notchPath";

const ICONS: Record<BottomNavKey, ComponentType<{ size?: number }>> = {
  accueil: HomeIcon,
  boutique: StoreIcon,
  suivi: RouteIcon,
  compte: UserIcon,
  panier: CartIcon,
};

// La géométrie de la barre, en pixels. PAD est la marge de chaque côté (le même padding-inline que .bottom-nav__bar dans
// components.css) : les cinq boutons se partagent le reste, et l'encoche ne touche jamais les coins arrondis. Le rayon de
// l'encoche (36,5 px) laisse 8,5 px autour du disque de 56 px.
const PAD = 36;
const NOTCH = { radius: 36.5, fillet: 12, corner: 20 };
const DURATION_MS = 480;

// Le centre du bouton `index` pour une barre de cette largeur.
const columnCenter = (index: number, width: number) => PAD + ((index + 0.5) * (width - 2 * PAD)) / 5;

// La même courbe que le rebond des icônes (cubic-bezier(0.34, 1.35, 0.5, 1)) : elle dépasse un peu, puis revient.
function ease(progress: number): number {
  const c1 = 1.1;
  const c3 = c1 + 1;
  return 1 + c3 * (progress - 1) ** 3 + c1 * (progress - 1) ** 2;
}

// La barre du bas des téléphones (01/12, demande du patron) : accueil, boutique, suivi, compte et panier. Un disque bleu
// glisse de bouton en bouton dans une encoche du bord du haut : il se place sous la page en cours, suit le doigt ou la
// souris quand on survole ou touche un autre bouton, et revient à la page en cours quand on s'en va. Le fond est un tracé
// SVG (notchPath) recalculé à chaque image de l'animation : des bords nets à toutes les densités d'écran, là où un filtre
// de flou rendait les contours granuleux. Le panier ouvre sa fenêtre (CartWindow, montée avec l'en-tête) au lieu de changer
// de page. L'en-tête garde le logo, la loupe de recherche de séries et le thème.
// Pas sur la commande : la page demande toute l'attention.
export default function BottomNav() {
  const pathname = usePathname();
  const dispatch = useAppDispatch();
  const { items, hydrated: loaded } = useAppSelector((state) => state.cart);
  const hydrated = useHydrated() && loaded;
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  // Le bouton survolé ou touché, tant que la page n'a pas changé : le disque y reste jusqu'à l'arrivée sur la page.
  const [previewed, setPreviewed] = useState<{ index: number; pathname: string } | null>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const barRef = useRef<HTMLUListElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const orbRef = useRef<HTMLLIElement>(null);
  // Où en est le tracé : le centre de l'encoche et son ouverture (0 à 1). Nul tant que rien n'a été dessiné.
  const drawn = useRef<{ cx: number; open: number } | null>(null);

  const onCheckout = pathname.startsWith("/commande");
  const active = activeBottomKey(pathname);
  const activeIndex = BOTTOM_NAV.findIndex((item) => item.key === active);
  const preview = previewed && previewed.pathname === pathname ? previewed.index : null;
  // Sans page en cours (mentions légales…) l'encoche reste fermée tant qu'on ne survole rien.
  const target = preview ?? activeIndex;

  // La taille de la barre (sa hauteur comprend la zone sûre de l'écran), suivie quand l'écran tourne.
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const measure = () => setSize({ width: bar.offsetWidth, height: bar.offsetHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    return () => observer.disconnect();
    // La barre n'existe pas sur la commande : on la mesure de nouveau quand on en revient.
  }, [onCheckout]);

  // Le dessin : à chaque changement de bouton, l'encoche et le disque glissent ensemble vers la nouvelle colonne.
  useEffect(() => {
    if (!size) return;
    const { width, height } = size;
    const goal = { cx: columnCenter(Math.max(target, 0), width), open: target < 0 ? 0 : 1 };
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
  }, [target, size]);

  if (onCheckout) {
    return null;
  }

  return (
    <>
      {/* La place de la barre sous le contenu : elle ne cache jamais le pied de page. */}
      <div aria-hidden="true" className="h-[calc(6.5rem+env(safe-area-inset-bottom))] lg:hidden" />
      <nav aria-label="Navigation mobile" className="bottom-nav lg:hidden">
        <ul ref={barRef} className="bottom-nav__bar" onPointerLeave={() => setPreviewed(null)}>
          {/* Le fond de la barre, percé de l'encoche : le tracé est posé par l'effet ci-dessus. */}
          <li aria-hidden="true" className="contents">
            <svg className="bottom-nav__bg" viewBox={`0 0 ${size?.width ?? 0} ${size?.height ?? 0}`}>
              <path ref={pathRef} />
            </svg>
          </li>
          <li ref={orbRef} aria-hidden="true" className="bottom-nav__slider" data-hidden={target < 0}>
            <span className="bottom-nav__orb" />
          </li>
          {BOTTOM_NAV.map((item, index) => {
            const Icon = ICONS[item.key];
            const shared = {
              "data-on": index === target,
              className: "bottom-nav__item",
              onPointerEnter: () => setPreviewed({ index, pathname }),
              onPointerDown: () => setPreviewed({ index, pathname }),
              onFocus: () => setPreviewed({ index, pathname }),
              onBlur: () => setPreviewed(null),
            };
            const content = (
              <>
                <span className="bottom-nav__icon">
                  <Icon size={24} />
                  {item.key === "panier" && hydrated && count > 0 ? (
                    <span className="bottom-nav__badge">{count}</span>
                  ) : null}
                </span>
                {/* Pas de texte visible (comme la maquette) : le nom reste pour les lecteurs d'écran. */}
                <span className="sr-only">
                  {item.key === "panier" && hydrated ? `Panier, ${count} article${count > 1 ? "s" : ""}` : item.label}
                </span>
              </>
            );
            return (
              <li key={item.key} className="contents">
                {item.href === null ? (
                  <button type="button" aria-haspopup="dialog" onClick={() => dispatch(openCart())} {...shared}>
                    {content}
                  </button>
                ) : (
                  <Link href={item.href} aria-current={item.key === active ? "page" : undefined} {...shared}>
                    {content}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
