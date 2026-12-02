"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Spinner from "@/components/ui/Spinner";
import { formatPrice } from "@/lib/format";
import { useAppSelector } from "@/lib/hooks";
import { useHydrated } from "@/lib/useHydrated";
import { showCartBar } from "./cartQuantity";
import { cartBarSummary } from "./cartSnapshot";
import { useCartPreview } from "./useCartPreview";

// La barre du panier (05/11), comme celle de Niwa Food : toujours visible en bas de la
// boutique dès qu'il y a un article ; les vignettes empilées disent d'un coup d'œil CE QUI est
// dans le panier. Un clic mène à la page du panier (01/12 : plus de fenêtre).
//
// Depuis le 13/11, elle s'affiche tout de suite, avec le panier gardé dans le navigateur
// (nombre d'articles et vignettes) : elle n'attend plus le réveil du serveur. Seul le total
// vient du serveur, jamais du navigateur : une roue le remplace tant qu'il n'est pas arrivé.
export default function CartBar() {
  const pathname = usePathname();
  const { items, hydrated: loaded } = useAppSelector((state) => state.cart);
  const hydrated = useHydrated() && loaded;
  const visible = hydrated && items.length > 0 && showCartBar(pathname);
  const { data: preview } = useCartPreview({ skip: !visible });

  if (!visible) {
    return null;
  }
  const { count, total, thumbs, hidden } = cartBarSummary(items, preview);
  const itemsLabel = `${count} article${count > 1 ? "s" : ""}`;

  return (
    <>
      {/* La place de la barre sous le contenu, seulement là où il y a la barre du bas (sous lg, 02/12, demande de Mehdi) : elle
          ne cache jamais le bas de la page, et il n'y a aucun vide sous le pied de page sur ordinateur. 5 rem et non 6 : la
          zone sûre de l'écran est déjà comptée dans la place de la barre du bas (BottomNav), qui vient juste après. */}
      <div aria-hidden="true" className="h-20 lg:hidden" />
      {/* Elle se pose au-dessus de la barre de navigation (BottomNav, disque du milieu compris). Sur ordinateur, il n'y a pas de
          barre du bas et l'en-tête a déjà le panier avec son nombre d'articles : elle y est cachée, sinon elle recouvrirait le
          pied de page. */}
      <div className="fixed inset-x-0 bottom-[calc(7.25rem+env(safe-area-inset-bottom))] z-30 px-4 lg:hidden">
        <Link
          href="/panier"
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
          <span className="flex min-w-0 flex-1 flex-col text-start">
            <span className="font-display text-base leading-tight font-bold truncate">Voir mon panier</span>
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
    </>
  );
}
