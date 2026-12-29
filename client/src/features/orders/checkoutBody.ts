import type { CartItem } from "@/types/api";
import { joinName } from "@/lib/personName";
import type { Fulfillment } from "./ordersApi";

// Ce que le formulaire de commande a rempli (adresse ET créneau : le mode choisi décide de ce
// qui part).
export type CheckoutValues = {
  firstName: string;
  lastName: string;
  phone: string;
  // Facultatif (29/12) : pour recevoir le récapitulatif et le lien de suivi.
  email?: string;
  wilaya: string;
  commune: string;
  address: string;
  note?: string;
  acceptTerms: boolean;
  acceptLimitations: boolean;
};

// Le corps de POST /orders (14/11) : une livraison avec son adresse ; une réservation sans rien de plus (20/12 : l'avance
// est fixée par le serveur). Une remarque vide n'est pas envoyée.
export function checkoutBody(
  fulfillment: Fulfillment,
  values: CheckoutValues,
  cart: { items: CartItem[]; cartHash: string },
) {
  const base = {
    items: cart.items,
    cartHash: cart.cartHash,
    // L'API garde un seul nom complet : « Prénom Nom ».
    fullName: joinName(values),
    phone: values.phone,
    acceptTerms: values.acceptTerms,
    acceptLimitations: values.acceptLimitations,
    ...(values.note ? { note: values.note } : {}),
    ...(values.email ? { email: values.email } : {}),
  };
  return fulfillment === "delivery"
    ? { ...base, fulfillment, wilaya: values.wilaya, commune: values.commune, address: values.address }
    : { ...base, fulfillment };
}
