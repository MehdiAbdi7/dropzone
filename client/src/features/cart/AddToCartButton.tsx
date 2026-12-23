"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowRightIcon, CartIcon, CheckIcon, PlusIcon } from "@/components/ui/icons";
import { formatPrice } from "@/lib/format";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { useHydrated } from "@/lib/useHydrated";
import type { Variant } from "@/types/api";
import { clampQuantity, quantityLimit } from "./cartQuantity";
import { MAX_PER_LINE, addItem } from "./cartSlice";
import { flyToCart } from "./flyToCart";
import QuantityStepper from "./QuantityStepper";

// L'achat d'une variante : la quantité est limitée au stock, avec un maximum de 10 par ligne.
// `onAdded` : appelé juste après l'ajout (la fenêtre d'un accessoire se ferme, 13/11).
export default function AddToCartButton({ variant, onAdded }: { variant: Variant; onAdded?: () => void }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const inCart = useAppSelector((state) => state.cart.items.find((item) => item.reference === variant.reference))?.quantity ?? 0;
  const hydrated = useHydrated();
  const [added, setAdded] = useState(false);
  // Le bouton devient vert avec une coche pendant un instant (06/12) : l'ajout se voit, même sans regarder le panier.
  const [justAdded, setJustAdded] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const linkTimer = useRef<number | undefined>(undefined);
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      window.clearTimeout(linkTimer.current);
    },
    [],
  );
  const [wanted, setWanted] = useState(1);
  // « Commander » (21/12) : l'article va au panier, puis le client arrive directement sur le formulaire. Déjà au maximum
  // dans le panier, rien n'est ajouté : on le mène seulement à la commande.
  const orderNow = () => {
    if (quantity > 0) dispatch(addItem({ reference: variant.reference, quantity, max: quantity + (hydrated ? inCart : 0) }));
    onAdded?.();
    router.push("/commande");
  };

  // Avant l'hydratation, le serveur ne connaît pas le panier : on compte 0 au panier.
  const limit = quantityLimit(variant, hydrated ? inCart : 0);
  // Changer d'option (stockage) ramène la quantité dans la nouvelle limite.
  const quantity = clampQuantity(wanted, limit);

  if (variant.stock === 0) {
    return (
      <button type="button" className="btn btn-secondary w-full" disabled>
        Rupture de stock
      </button>
    );
  }

  return (
    <div className="space-y-3">
      {/* Un seul exemplaire possible (une occasion) et rien au panier : le sélecteur de quantité ne sert à rien, on le cache (30/11, la carte tenait pas dans l'écran). */}
      {limit > 1 || inCart > 0 ? (
        <div className="flex flex-wrap items-center gap-3">
          {/* Tout le stock est déjà au panier (21/12) : un sélecteur bloqué à 0 ne sert à rien, le message suffit. */}
          {limit > 0 ? <QuantityStepper value={quantity} max={limit} onChange={setWanted} /> : null}
          <span className="text-sm text-ink-muted">
            {inCart > 0 && hydrated
              ? limit > 0
                ? `${inCart} déjà au panier, encore ${limit} possible${limit > 1 ? "s" : ""}`
                : `${inCart} au panier, c'est le maximum`
              : `${Math.min(variant.stock, MAX_PER_LINE)} au plus`}
          </span>
        </div>
      ) : null}
      <div className="flex flex-col items-center gap-2">
      {/* Les deux boutons remplissent la barre à toutes les tailles (23/12, remarque de Mehdi : sur tablette, ils flottaient au milieu) :
          trois cinquièmes pour « Commander », deux pour le panier. Un plafond sur ordinateur, pour ne pas s'étirer sans fin. */}
      <div className="flex w-full items-center justify-center gap-3 max-[19rem]:flex-wrap lg:landscape:max-w-[34rem]">
        {/* « Commander » est l'action principale (21/12) : grand, avec le prix. « Ajouter au panier » est bleu aussi mais plus petit. */}
        <button type="button" className="btn btn-primary min-h-12 flex-[2] gap-3 rounded-xl px-3 whitespace-nowrap max-sm:py-0 sm:flex-[3] lg:min-h-11" onClick={orderNow}>
          {/* Sur téléphone, le prix sous « Commander » (22/12) : c'est le seul endroit où il reste visible, et sur une ligne un
              gros prix ne tiendrait pas à côté du panier. */}
          <span className="max-sm:flex max-sm:flex-col max-sm:items-center max-sm:leading-tight">
            <span className="max-sm:text-xs max-sm:font-semibold">Commander</span>
            <span aria-hidden="true" className="max-sm:hidden"> · </span>
            <span className="max-sm:font-display max-sm:text-[1.0625rem] max-sm:font-bold">{formatPrice(variant.price * Math.max(quantity, 1))}</span>
          </span>
          <ArrowRightIcon size={18} aria-hidden className="max-[22rem]:hidden" />
        </button>
        <button
          ref={button}
          type="button"
          className={`btn min-h-12 w-auto rounded-xl whitespace-nowrap sm:flex-[2] sm:px-3 lg:min-h-11 sm:text-sm ${justAdded ? "btn-added" : "btn-primary"} ${justAdded || limit === 0 ? "min-w-0 flex-1 px-3" : "shrink-0 px-5"}`}
          disabled={limit === 0}
          aria-label={justAdded || limit === 0 ? undefined : "Ajouter au panier"}
          onClick={() => {
            dispatch(addItem({ reference: variant.reference, quantity, max: quantity + (hydrated ? inCart : 0) }));
            if (button.current) flyToCart(button.current);
            setJustAdded(true);
            window.clearTimeout(timer.current);
            timer.current = window.setTimeout(() => setJustAdded(false), 1800);
            // Le lien « Voir le panier » s'efface après coup (21/12) : il restait affiché pour toujours, coincé contre les
            // boutons dans la barre d'achat fixe du mobile.
            setAdded(true);
            window.clearTimeout(linkTimer.current);
            linkTimer.current = window.setTimeout(() => setAdded(false), 4000);
            setWanted(1);
            onAdded?.();
          }}
        >
          {justAdded ? (
            <span className="inline-flex items-center gap-2">
              <CheckIcon className="added-check size-5" />
              Ajouté
            </span>
          ) : limit === 0 ? (
            <>
              {/* Plus court sur mobile (21/12) : « Commander » doit rester le plus large des deux boutons. */}
              <span className="sm:hidden">Au panier</span>
              <span className="max-sm:hidden">Déjà au panier</span>
            </>
          ) : (
            <>
              {/* Les icônes « + » et panier partout ; le texte seulement dès la taille tablette (le nom reste lu par `aria-label`). */}
              {/* Le panier avec une pastille « + » sur son coin haut droit, comme dans les applis d'achat. */}
              <span aria-hidden className="relative inline-flex sm:mr-2">
                <CartIcon size={22} />
                <span className="absolute -top-1.5 -right-2 flex size-4 items-center justify-center rounded-full bg-white text-blue shadow-sm">
                  <PlusIcon size={11} className="[stroke-width:3.5]" />
                </span>
              </span>
              <span className="max-sm:hidden">Ajouter au panier</span>
            </>
          )}
        </button>
      </div>
        {/* aria-live : un lecteur d'écran annonce l'ajout. Sur sa propre ligne (21/12) : coincé dans la rangée des boutons, le
            lien écrasait leur largeur. `empty:hidden` : vide, il ne prend aucune place. */}
        <p aria-live="polite" className="text-sm empty:hidden">
          {added ? (
            <Link href="/panier" className="font-semibold text-blue-ink underline">
              Ajouté. Voir le panier
            </Link>
          ) : null}
        </p>
      </div>
    </div>
  );
}
