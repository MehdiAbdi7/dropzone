"use client";

import { useState } from "react";
import { formatPrice } from "@/lib/format";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { useHydrated } from "@/lib/useHydrated";
import type { Variant } from "@/types/api";
import { clampQuantity, quantityLimit } from "./cartQuantity";
import { MAX_PER_LINE, addItem, openCart } from "./cartSlice";
import QuantityStepper from "./QuantityStepper";

// L'achat d'une variante : la quantité est limitée au stock, avec un maximum de 10 par ligne.
// `onAdded` : appelé juste après l'ajout (la fenêtre d'un accessoire se ferme, 13/11).
export default function AddToCartButton({ variant, onAdded }: { variant: Variant; onAdded?: () => void }) {
  const dispatch = useAppDispatch();
  const inCart = useAppSelector((state) => state.cart.items.find((item) => item.sku === variant.sku))?.quantity ?? 0;
  const hydrated = useHydrated();
  const [added, setAdded] = useState(false);
  const [wanted, setWanted] = useState(1);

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
          <QuantityStepper value={quantity} max={limit} onChange={setWanted} />
          <span className="text-sm text-ink-muted">
            {inCart > 0 && hydrated
              ? `${inCart} déjà au panier, encore ${limit} possible${limit > 1 ? "s" : ""}`
              : `${Math.min(variant.stock, MAX_PER_LINE)} au plus`}
          </span>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="btn btn-primary flex-1"
          disabled={limit === 0}
          onClick={() => {
            dispatch(addItem({ sku: variant.sku, quantity, max: quantity + (hydrated ? inCart : 0) }));
            setAdded(true);
            setWanted(1);
            onAdded?.();
          }}
        >
          {limit === 0
            ? "Déjà au maximum dans votre panier"
            : `Ajouter au panier · ${formatPrice(variant.price * quantity)}`}
        </button>
        {/* aria-live : un lecteur d'écran annonce l'ajout. */}
        <p aria-live="polite" className="text-sm">
          {added ? (
            <button type="button" className="font-semibold text-blue-ink underline" onClick={() => dispatch(openCart())}>
              Ajouté. Voir le panier
            </button>
          ) : null}
        </p>
      </div>
    </div>
  );
}
