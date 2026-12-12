import { CONDITION_LABELS } from "@/config/catalog";
import { STORE_INFO } from "@/config/storeInfo";
import { warrantyLabel } from "@/config/warranty";
import { formatDate, formatOptions, formatPrice } from "@/lib/format";
import { reservationWhere } from "@/lib/pickupLabel";
import type { OrderDetail } from "@/types/api";
import { advanceSplit, isFinished } from "./orderProgress";

// Ce que dit le bon de commande du site (lot 6), sans React ni dessin : testé à part. Le même texte sert à
// l'image que le client enregistre sur son téléphone (slipImage.ts).
export type SlipRows = {
  shop: string;
  city: string;
  title: string;
  number: string;
  date: string;
  where: string;
  items: { title: string; detail: string; price: string }[];
  // null pour un retrait : pas de livraison.
  shipping: string | null;
  total: string;
  payNote: string;
  // Réservation illimitée dont l'avance est reçue (12/12) : deux lignes sous le total, à la place de `payNote`.
  split: { advance: { label: string; amount: string }; rest: { label: string; amount: string } } | null;
  footer: string;
};

export function slipRows(order: OrderDetail): SlipRows {
  const reservation = reservationWhere(order);
  const place = [order.commune, order.wilaya].filter(Boolean).join(", ");
  return {
    shop: STORE_INFO.name,
    city: STORE_INFO.city,
    title: "BON DE COMMANDE",
    number: order.reference,
    date: formatDate(order.createdAt),
    where: reservation ?? `Livraison${place ? ` à ${place}` : ""}`,
    items: order.items.map((item) => ({
      title: `${item.quantity} × ${item.name}`,
      detail: [
        CONDITION_LABELS[item.condition],
        Object.keys(item.options).length ? formatOptions(item.options) : null,
        warrantyLabel(item.warrantyMonths),
      ]
        .filter(Boolean)
        .join(" · "),
      price: item.isGift ? "Offert" : formatPrice(item.unitPrice * item.quantity),
    })),
    shipping: order.type === "delivery" ? (order.shippingFee === 0 ? "Offerte" : formatPrice(order.shippingFee)) : null,
    total: formatPrice(order.total),
    payNote: slipPayNote(order),
    split: slipSplit(order),
    footer:
      "Ce bon n'est pas une facture : la facture est remise par le magasin. Pour suivre la commande, indiquez ce numéro et votre téléphone sur la page « Suivi ».",
  };
}

// L'avance et le reste en deux lignes, une fois l'avance reçue : le client montre ce bon au magasin pour payer la suite.
export function slipSplit(order: OrderDetail): SlipRows["split"] {
  const split = advanceSplit(order);
  if (!split || !order.advancePaidAt) return null;
  return { advance: { label: split.advanceLabel, amount: formatPrice(split.advance) }, rest: { label: split.restLabel, amount: formatPrice(split.rest) } };
}

// Sous le total : ce qui reste à payer, ou, commande terminée, que c'est payé (04/12, demande de Mehdi).
export function slipPayNote(order: OrderDetail): string {
  const split = advanceSplit(order);
  if (split) return `${split.advanceLabel} : ${formatPrice(split.advance)}. ${split.restLabel} : ${formatPrice(split.rest)}.`;
  return `${isFinished(order.status) ? "Payé" : "À payer"} ${order.type === "pickup" ? "au magasin" : "à la livraison"}`;
}

// Quand le bon existe (lot 6) : pour une commande du site, en livraison ou en retrait, tant qu'elle n'est pas
// annulée, expirée ou retournée. Une vente au magasin ou un échange n'est pas une commande du site : leur
// papier est la facture, donnée par le magasin.
export function slipAvailable(order: Pick<OrderDetail, "type" | "status">): boolean {
  if (order.type !== "delivery" && order.type !== "pickup") return false;
  return order.status !== "cancelled" && order.status !== "expired" && order.status !== "returned";
}
