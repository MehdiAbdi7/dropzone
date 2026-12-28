"use client";

import { shownReference } from "@/features/shop/dealLabels";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowRightIcon, CartIcon, CheckIcon, PlusIcon, TruckIcon } from "@/components/ui/icons";
import { formatPrice } from "@/lib/format";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { useHydrated } from "@/lib/useHydrated";
import type { Variant } from "@/types/api";
import { buyNote, clampQuantity, quantityLimit } from "./cartQuantity";
import { addItem } from "./cartSlice";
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

  const now = hydrated ? inCart : 0;
  const note = buyNote({ price: variant.price, quantity, limit, inCart: now });
  return (
    // Le prix, la quantité, puis les deux boutons (26/12, refonte de la barre demandée par Mehdi) : le prix était noyé dans
    // « Commander », et deux boutons du même bleu ne disaient pas lequel est le principal. La mise en page est dans buy-bar.css.
    <div className="buy">
      <div className="buy-price">
        <p className="font-display font-bold whitespace-nowrap">{formatPrice(variant.price * Math.max(quantity, 1))}</p>
        {/* aria-live : un lecteur d'écran annonce l'ajout. Le lien prend la place du petit texte, rien ne bouge autour. */}
        <p aria-live="polite" className="text-ink-muted">
          {added ? (
            <Link href="/panier" className="font-semibold text-blue-ink underline">
              Ajouté. Voir le panier
            </Link>
          ) : note === "Livraison offerte" ? (
            // La livraison offerte se voit d'un coup d'œil (26/12) : une étiquette verte avec son camion.
            <span className="buy-free">
              <TruckIcon size={14} aria-hidden />
              {note}
            </span>
          ) : (
            note
          )}
          {/* La référence de ce qu'on achète, avec son prix (27/12) ; cachée dès qu'il y en a plusieurs : elle n'est attribuée qu'à la commande. */}
          {shownReference(variant) ? <span className="ml-2 whitespace-nowrap">Réf. {shownReference(variant)}</span> : null}
        </p>
      </div>
      {/* Un seul exemplaire possible (une occasion), ou tout le stock déjà au panier : rien à régler (30/11). */}
      {limit > 1 ? <QuantityStepper value={quantity} max={limit} onChange={setWanted} /> : null}
      <div className="buy-main">
        {/* Sur téléphone, l'icône seule, toujours de la même taille : « Commander » garde la place. */}
        <button
          ref={button}
          type="button"
          className={`btn buy-cart ${justAdded ? "btn-added" : ""}`}
          disabled={limit === 0}
          aria-label={justAdded ? "Ajouté" : limit === 0 ? "Déjà au panier" : "Ajouter au panier"}
          onClick={() => {
            dispatch(addItem({ reference: variant.reference, quantity, max: quantity + now }));
            if (button.current) flyToCart(button.current);
            setJustAdded(true);
            window.clearTimeout(timer.current);
            timer.current = window.setTimeout(() => setJustAdded(false), 1800);
            // Le lien « Voir le panier » s'efface après coup (21/12) : il restait affiché pour toujours.
            setAdded(true);
            window.clearTimeout(linkTimer.current);
            linkTimer.current = window.setTimeout(() => setAdded(false), 4000);
            setWanted(1);
            onAdded?.();
          }}
        >
          {justAdded || limit === 0 ? (
            <CheckIcon size={22} className={justAdded ? "added-check" : undefined} />
          ) : (
            // Le panier avec une pastille « + » sur son coin haut droit, comme dans les applis d'achat.
            <span aria-hidden className="relative inline-flex">
              <CartIcon size={22} />
              <span className="absolute -top-1.5 -right-2 flex size-4 items-center justify-center rounded-full bg-blue text-white">
                <PlusIcon size={11} className="[stroke-width:3.5]" />
              </span>
            </span>
          )}
          <span aria-hidden className="max-sm:hidden">
            {justAdded ? "Ajouté" : limit === 0 ? "Déjà au panier" : "Ajouter au panier"}
          </span>
        </button>
        {/* « Commander » est l'action principale (21/12) : le seul bouton plein. */}
        <button type="button" className="btn btn-primary buy-order" onClick={orderNow}>
          Commander
          <ArrowRightIcon size={18} aria-hidden />
        </button>
      </div>
    </div>
  );
}
