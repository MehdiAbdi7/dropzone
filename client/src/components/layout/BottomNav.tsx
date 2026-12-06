"use client";

import { usePathname } from "next/navigation";
import type { ComponentType } from "react";
import { CartIcon, HomeIcon, RouteIcon, StoreIcon, UserIcon } from "@/components/ui/icons";
import { useAppSelector } from "@/lib/hooks";
import { useHydrated } from "@/lib/useHydrated";
import { useBoutiqueHref } from "@/features/shop/useBoutiqueHref";
import { BOTTOM_NAV, type BottomNavKey, activeBottomKey } from "./navigation";
import NotchNav, { type NotchEntry } from "./NotchNav";

const ICONS: Record<BottomNavKey, ComponentType<{ size?: number }>> = {
  accueil: HomeIcon,
  boutique: StoreIcon,
  suivi: RouteIcon,
  compte: UserIcon,
  panier: CartIcon,
};

// La barre du bas du site sur téléphone (01/12, demande du patron) : accueil, boutique, suivi, compte et panier. Le panier
// est une vraie page (/panier) : le disque y glisse comme sur les autres boutons. Toute la mécanique (encoche, disque,
// animation) est dans NotchNav, que le back-office utilise aussi. L'en-tête garde le logo, la loupe de recherche de séries
// et le thème. Pas sur la commande : la page demande toute l'attention.
export default function BottomNav() {
  const pathname = usePathname();
  const { items, hydrated: loaded } = useAppSelector((state) => state.cart);
  const hydrated = useHydrated() && loaded;
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  const active = activeBottomKey(pathname);
  const boutiqueHref = useBoutiqueHref();

  if (pathname.startsWith("/commande")) {
    return null;
  }

  const entries: NotchEntry[] = BOTTOM_NAV.map((item) => ({
    key: item.key,
    label: item.label,
    icon: ICONS[item.key],
    // « Boutique » ramène à la dernière page de la boutique vue (shopMemory.ts).
    href: item.key === "boutique" ? boutiqueHref : item.href,
    active: item.key === active,
    ...(item.key === "panier"
      ? {
          srLabel: hydrated ? `Panier, ${count} article${count > 1 ? "s" : ""}` : item.label,
          badge: hydrated && count > 0 ? <span key={count} className="bottom-nav__badge cart-pop">{count}</span> : null,
        }
      : {}),
  }));

  return (
    <>
      {/* La place de la barre sous le contenu : elle ne cache jamais le pied de page. */}
      <div aria-hidden="true" className="h-[calc(6.25rem+env(safe-area-inset-bottom))] lg:hidden" />
      <NotchNav entries={entries} ariaLabel="Navigation mobile" labels />
    </>
  );
}
