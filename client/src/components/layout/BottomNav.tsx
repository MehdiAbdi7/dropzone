"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ComponentType, type CSSProperties } from "react";
import { CartIcon, HomeIcon, RouteIcon, StoreIcon, UserIcon } from "@/components/ui/icons";
import { openCart } from "@/features/cart/cartSlice";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { useHydrated } from "@/lib/useHydrated";
import { BOTTOM_NAV, type BottomNavKey, activeBottomKey } from "./navigation";

const ICONS: Record<BottomNavKey, ComponentType<{ size?: number }>> = {
  accueil: HomeIcon,
  boutique: StoreIcon,
  suivi: RouteIcon,
  compte: UserIcon,
  panier: CartIcon,
};

// La barre du bas des téléphones (01/12, demande du patron) : accueil, boutique, suivi, compte et panier. Un disque bleu
// glisse de bouton en bouton : il se place sous la page en cours, suit le doigt ou la souris quand on survole ou touche
// un autre bouton, et revient à la page en cours quand on s'en va. Le glissement est du CSS (components.css,
// .bottom-nav__slider) : ici on choisit seulement la colonne (--i). Le panier ouvre sa fenêtre (CartWindow, montée avec
// l'en-tête) au lieu de changer de page. L'en-tête garde le logo, la recherche de séries et le thème.
// Pas sur la commande : la page demande toute l'attention.
export default function BottomNav() {
  const pathname = usePathname();
  const dispatch = useAppDispatch();
  const { items, hydrated: loaded } = useAppSelector((state) => state.cart);
  const hydrated = useHydrated() && loaded;
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  // Le bouton survolé ou touché, tant que la page n'a pas changé : le disque y reste jusqu'à l'arrivée sur la page.
  const [previewed, setPreviewed] = useState<{ index: number; pathname: string } | null>(null);

  if (pathname.startsWith("/commande")) {
    return null;
  }
  const active = activeBottomKey(pathname);
  const activeIndex = BOTTOM_NAV.findIndex((item) => item.key === active);
  const preview = previewed && previewed.pathname === pathname ? previewed.index : null;
  // Sans page en cours (mentions légales…) le disque reste caché tant qu'on ne survole rien.
  const target = preview ?? activeIndex;

  return (
    <>
      {/* La place de la barre sous le contenu : elle ne cache jamais le pied de page. */}
      <div aria-hidden="true" className="h-[calc(6.5rem+env(safe-area-inset-bottom))] lg:hidden" />
      {/* Le filtre qui arrondit les épaules de l'encoche : flou, puis on durcit la transparence (seuil autour de 50 %). */}
      <svg width="0" height="0" aria-hidden="true" className="absolute">
        <filter id="bottom-nav-goo" x="-10%" y="-80%" width="120%" height="260%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="10" result="blur" />
          <feColorMatrix in="blur" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 28 -13" />
        </filter>
      </svg>
      <nav aria-label="Navigation mobile" className="bottom-nav lg:hidden">
        <ul
          className="bottom-nav__bar"
          style={{ "--i": Math.max(target, 0) } as CSSProperties}
          onPointerLeave={() => setPreviewed(null)}
        >
          {/* Le fond de la barre, percé de l'encoche, puis le disque bleu : tous deux se placent sur la colonne --i. */}
          <li aria-hidden="true" className="bottom-nav__goo">
            <span className="bottom-nav__shape" data-hidden={target < 0} />
          </li>
          <li aria-hidden="true" className="bottom-nav__slider" data-hidden={target < 0}>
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
