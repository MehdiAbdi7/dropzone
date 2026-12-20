"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Une commande arrêtée (annulée, expirée, retournée) a remis ses articles en vente (21/12). Le navigateur garde pourtant
// 30 s les pages déjà visitées (`staleTimes` de next.config.ts) : le client aurait revu l'appareil « indisponible » en
// revenant à la boutique. Dès que le suivi montre la commande arrêtée, on vide cette mémoire : la boutique se relit.
export default function FreshShopOnStop() {
  const router = useRouter();
  useEffect(() => {
    router.refresh();
  }, [router]);
  return null;
}
