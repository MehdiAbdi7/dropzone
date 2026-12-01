"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ComponentType, type CSSProperties } from "react";
import { HomeIcon, RouteIcon, SearchIcon, StoreIcon, UserIcon } from "@/components/ui/icons";
import { BOTTOM_NAV, type BottomNavKey, activeBottomKey } from "./navigation";

const ICONS: Record<BottomNavKey, ComponentType<{ size?: number }>> = {
  accueil: HomeIcon,
  recherche: SearchIcon,
  boutique: StoreIcon,
  suivi: RouteIcon,
  compte: UserIcon,
};

// La barre du bas des téléphones (01/12, demande du patron) : accueil, recherche, boutique, suivi et compte. Un disque
// dégradé glisse de bouton en bouton : il se place sous la page en cours, suit le doigt ou la souris quand on survole
// ou touche un autre bouton, et revient à la page en cours quand on s'en va. Le glissement est du CSS (components.css,
// .bottom-nav__slider) : ici on choisit seulement la colonne (--i). L'en-tête ne garde que le logo, le panier et le thème.
// Pas sur la commande : la page demande toute l'attention.
export default function BottomNav() {
  const pathname = usePathname();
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
        <filter id="bottom-nav-goo" x="-5%" y="-60%" width="110%" height="220%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="blur" />
          <feColorMatrix in="blur" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10" />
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
            return (
              <li key={item.key} className="contents">
                <Link
                  href={item.href}
                  aria-current={item.key === active ? "page" : undefined}
                  data-on={index === target}
                  className="bottom-nav__item"
                  onPointerEnter={() => setPreviewed({ index, pathname })}
                  onPointerDown={() => setPreviewed({ index, pathname })}
                  onFocus={() => setPreviewed({ index, pathname })}
                  onBlur={() => setPreviewed(null)}
                >
                  <span className="bottom-nav__icon">
                    <Icon size={24} />
                  </span>
                  {/* Pas de texte visible (comme la maquette) : le nom reste pour les lecteurs d'écran. */}
                  <span className="sr-only">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
