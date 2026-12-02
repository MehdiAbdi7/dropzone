"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Spinner from "@/components/ui/Spinner";
import { formatPrice } from "@/lib/format";
import { useAppSelector } from "@/lib/hooks";
import { useHydrated } from "@/lib/useHydrated";
import { FORCE_MS, atPageEnd, cartBarShown, nextScroll, type ScrollMemory } from "./cartBarVisibility";
import { showCartBar } from "./cartQuantity";
import { cartBarSummary } from "./cartSnapshot";
import { useCartPreview } from "./useCartPreview";

// La barre du panier (05/11), comme celle de Niwa Food : visible sur la boutique dès qu'il y a un article ; les vignettes
// empilées disent d'un coup d'œil CE QUI est dans le panier. Un clic mène à la page du panier (01/12 : plus de fenêtre).
//
// Depuis le 13/11, elle s'affiche tout de suite, avec le panier gardé dans le navigateur
// (nombre d'articles et vignettes) : elle n'attend plus le réveil du serveur. Seul le total
// vient du serveur, jamais du navigateur : une roue le remplace tant qu'il n'est pas arrivé.
//
// Depuis le 02/12 (demande de Mehdi), elle ne s'affiche que sur ordinateur : sur téléphone, le lien Panier de la barre du bas
// suffit, et le lien Boutique ramène à la page où on était (shopMemory.ts). Elle ne gêne pas la lecture : elle se cache quand
// on fait défiler vers le bas et revient en remontant, se cache tout en bas de la page (elle ne recouvre jamais le pied de
// page), et se montre quelques secondes à chaque ajout d'article. Les règles sont dans cartBarVisibility.ts.
export default function CartBar() {
  const pathname = usePathname();
  const { items, hydrated: loaded } = useAppSelector((state) => state.cart);
  const hydrated = useHydrated() && loaded;
  const visible = hydrated && items.length > 0 && showCartBar(pathname);
  const { data: preview } = useCartPreview({ skip: !visible });
  const count = items.reduce((sum, item) => sum + item.quantity, 0);

  const [hiddenByScroll, setHiddenByScroll] = useState(false);
  // Au départ la page est supposée assez longue : la mesure réelle arrive dès le premier défilement ou changement de taille.
  const [atEnd, setAtEnd] = useState(false);
  const [forced, setForced] = useState(false);
  const memory = useRef<ScrollMemory>({ anchor: 0, hiddenByScroll: false });
  const previousCount = useRef<number | null>(null);

  // Le défilement et la taille de la page : un seul calcul par image (requestAnimationFrame), pas un par événement.
  useEffect(() => {
    if (!visible) return;
    let frame = 0;
    function update() {
      frame = 0;
      const y = window.scrollY;
      memory.current = nextScroll(memory.current, y);
      setHiddenByScroll(memory.current.hiddenByScroll);
      setAtEnd(atPageEnd(y, window.innerHeight, document.documentElement.scrollHeight));
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    // La page peut grandir sans défilement (images, listes chargées) : on la relit.
    const observer = new ResizeObserver(schedule);
    observer.observe(document.body);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [visible, pathname]);

  // Un article de plus : la barre se montre quelques secondes, même tout en bas de la page ou en train de descendre.
  useEffect(() => {
    if (!hydrated) return;
    const before = previousCount.current;
    previousCount.current = count;
    if (before === null || count <= before) return;
    setForced(true);
    const timer = window.setTimeout(() => setForced(false), FORCE_MS);
    return () => window.clearTimeout(timer);
  }, [count, hydrated]);

  if (!visible) {
    return null;
  }
  const shown = cartBarShown({ hiddenByScroll, atEnd, forced });
  const { total, thumbs, hidden } = cartBarSummary(items, preview);
  const itemsLabel = `${count} article${count > 1 ? "s" : ""}`;

  return (
    // Cachée sous `lg` (téléphone et tablette, là où la barre du bas prend le relais). Quand le défilement la cache,
    // elle glisse vers le bas et ne reçoit plus le clic.
    <div
      className={`fixed inset-x-0 bottom-4 z-30 hidden px-3 transition duration-300 ease-out lg:block ${
        shown ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"
      }`}
    >
      <Link
        href="/panier"
        tabIndex={shown ? undefined : -1}
        aria-hidden={shown ? undefined : true}
        aria-label={`Voir mon panier, ${itemsLabel}${total !== null ? `, ${formatPrice(total)}` : ""}`}
        className="mx-auto flex h-16 w-full max-w-md items-center gap-3 rounded-full bg-blue ps-2.5 pe-4 text-on-brand shadow-[0_14px_38px_-10px_rgba(0,0,0,0.65)] transition-transform hover:scale-[1.02] active:scale-[0.99]"
      >
        <span aria-hidden="true" className="flex shrink-0 items-center">
          {thumbs.map((src, index) => (
            <span
              key={`${src}-${index}`}
              className={`flex size-11 items-center justify-center overflow-hidden rounded-full border-2 border-blue bg-white ${index > 0 ? "-ms-4" : ""}`}
              style={{ zIndex: thumbs.length - index }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" className="size-full object-contain" />
            </span>
          ))}
          {hidden > 0 ? (
            <span className="-ms-4 flex size-11 items-center justify-center rounded-full border-2 border-blue bg-white/25 text-xs font-bold tabular-nums">
              +{hidden}
            </span>
          ) : null}
        </span>
        <span className="flex min-w-0 flex-1 flex-col text-start leading-tight">
          <span className="truncate font-display text-base font-bold">Voir mon panier</span>
          <span className="text-xs font-semibold tabular-nums opacity-80">{itemsLabel}</span>
        </span>
        <span className="shrink-0 font-display text-base font-bold tabular-nums">
          {total !== null ? formatPrice(total) : <Spinner className="size-5" />}
        </span>
        <span aria-hidden="true" className="shrink-0 text-lg">
          →
        </span>
      </Link>
    </div>
  );
}
