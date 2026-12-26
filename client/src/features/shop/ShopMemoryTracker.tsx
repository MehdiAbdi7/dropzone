"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { DEALS_HOME } from "./links";
import { forgetShopPage, isRememberable, rememberShopPage } from "./shopMemory";

// Ne rend rien : à chaque page de la boutique, note son adresse complète (avec ?etat=…&couleur=…) pour le lien « Boutique »
// (voir shopMemory.ts). Placé dans son propre <Suspense> par le layout, comme RouteTransition, à cause de useSearchParams.
export default function ShopMemoryTracker() {
  const pathname = usePathname();
  const search = useSearchParams().toString();

  useEffect(() => {
    // « Nos occasions » s'ouvre depuis l'accueil : le menu « Boutique » mène toujours à toute la Boutique (26/12, demande de Mehdi).
    if (pathname === DEALS_HOME) {
      forgetShopPage();
    } else if (isRememberable(pathname)) {
      rememberShopPage(search ? `${pathname}?${search}` : pathname);
    }
  }, [pathname, search]);

  return null;
}
