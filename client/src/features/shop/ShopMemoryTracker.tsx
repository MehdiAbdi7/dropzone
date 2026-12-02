"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { isRememberable, rememberShopPage } from "./shopMemory";

// Ne rend rien : à chaque page de la boutique, note son adresse complète (avec ?etat=…&couleur=…) pour le lien « Boutique »
// (voir shopMemory.ts). Placé dans son propre <Suspense> par le layout, comme RouteTransition, à cause de useSearchParams.
export default function ShopMemoryTracker() {
  const pathname = usePathname();
  const search = useSearchParams().toString();

  useEffect(() => {
    if (isRememberable(pathname)) {
      rememberShopPage(search ? `${pathname}?${search}` : pathname);
    }
  }, [pathname, search]);

  return null;
}
