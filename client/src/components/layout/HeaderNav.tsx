"use client";

import { usePathname } from "next/navigation";
import { useBoutiqueHref } from "@/features/shop/useBoutiqueHref";
import { activeNavKey } from "./navigation";
import NavLinks from "./NavLinks";

// La navigation des grands écrans, avec le lien de la page en cours souligné.
export default function HeaderNav() {
  const active = activeNavKey(usePathname());
  const boutiqueHref = useBoutiqueHref();
  return <NavLinks active={active} boutiqueHref={boutiqueHref} />;
}
