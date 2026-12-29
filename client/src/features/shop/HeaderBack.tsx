"use client";

import Link from "next/link";
import { type RefObject, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronRightIcon } from "@/components/ui/icons";

// Sur téléphone et tablette debout, quand le bloc qui porte le bouton « Retour » sort de l'écran, le bouton passe dans l'en-tête, à côté
// du logo (27/12 sur la fiche, 29/12 sur les résultats, demandes de Mehdi). 80 px : la hauteur de l'en-tête, qui cache déjà le bloc.
export default function HeaderBack({ watch, href, label = "Retour" }: { watch: RefObject<HTMLElement | null>; href: string; label?: string }) {
  const [gone, setGone] = useState(false);

  useEffect(() => {
    if (!watch.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setGone(!entry.isIntersecting && entry.boundingClientRect.top < 80), { rootMargin: "-80px 0px 0px 0px" });
    observer.observe(watch.current);
    return () => observer.disconnect();
  }, [watch]);

  const slot = gone ? document.getElementById("header-back") : null;
  if (!slot) return null;
  return createPortal(
    <Link href={href} className="icon-btn bg-blue text-white shadow-none lg:hidden" aria-label={label}>
      <ChevronRightIcon size={26} className="rotate-180" />
    </Link>,
    slot,
  );
}
