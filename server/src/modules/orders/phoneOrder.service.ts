import { prisma } from "../../config/db.js";
import { computeShippingFee } from "../../config/shipping.js";
import { AppError } from "../../utils/AppError.js";
import { offlineColumns, type OfflineStamp } from "../offline/offline.service.js";
import { refreshMinPrice } from "../products/product.service.js";
import { issueDailyNumber } from "./dailyNumber.js";
import { reservationFields, takeStock, variantCosts, withPickupDay } from "./order.service.js";
import type { PhoneOrderInput } from "./order.schema.js";
import { priceTicket, ticketItems } from "./ticket.service.js";
import { perUnit } from "../products/variantUnits.js";

// Une commande prise par téléphone (19/11) : un client appelle, le vendeur saisit la livraison ou la réservation.
// Elle démarre comme une commande du site (« À confirmer » ou « Réservée »), sans compte client, et garde
// l'employé qui l'a saisie (`takenById`). Le calcul du ticket est celui du comptoir (`priceTicket`, partagé avec
// la vente et l'échange) : cadeaux d'une affaire, stock, limitations, prix accordés. Aucun argent n'entre : le
// client paie à la livraison, ou au retrait de sa réservation.
// `offline` (09/12) : la commande a été saisie sans réseau ; voir createStoreSale.
export async function createPhoneOrder(input: PhoneOrderInput, userId: number, now: Date = new Date(), offline?: OfflineStamp) {
  return prisma.$transaction(async (tx) => {
    // Le lieu et le moment d'abord : une réservation refusée ne doit rien coûter, ni stock ni numéro du jour.
    let where;
    let shippingOf: (subtotal: number) => number;
    // La réservation (20/12) : la même avance que sur le site, fixée une fois le total connu.
    let reservation: Awaited<ReturnType<typeof reservationFields>> | null = null;
    if (input.fulfillment === "delivery") {
      where = { type: "delivery" as const, status: "pending" as const, wilaya: input.wilaya, commune: input.commune, address: input.address };
      // Les frais saisis à la main priment ; sinon ceux du site.
      shippingOf = (subtotal) => input.shippingFee ?? computeShippingFee(subtotal);
    } else {
      reservation = await reservationFields(tx);
      where = { type: "pickup" as const, status: "reserved" as const };
      shippingOf = () => 0;
    }

    const ticket = await priceTicket(tx, input.lines, input.acceptLimitations);
    const { cart, priced } = ticket;
    const shippingFee = shippingOf(priced.subtotal);

    const units = await takeStock(tx, cart.lines, "la commande");
    // Le numéro du jour, dans la même transaction : une commande refusée plus haut n'en prend pas.
    const { dailyNumber, businessDate } = await issueDailyNumber(tx, now, offline);
    const costs = await variantCosts(tx, cart.lines.map((line) => line.reference));

    const order = await tx.order.create({
      data: {
        dailyNumber,
        businessDate,
        ...offlineColumns(offline),
        ...where,
        ...reservation?.(priced.subtotal + shippingFee),
        takenById: userId,
        fullName: input.fullName,
        phone: input.phone,
        note: input.note,
        subtotal: priced.subtotal,
        shippingFee,
        total: priced.subtotal + shippingFee,
        limitationsAccepted: cart.limitations.length > 0,
        items: { create: perUnit(ticketItems(ticket, costs, userId), units) },
      },
      select: {
        id: true,
        number: true,
        reference: true,
        dailyNumber: true,
        total: true,
        type: true,
        status: true,
        pickupDate: true,
        pickupTime: true,
        reservationMode: true,
        advanceAmount: true,
      },
    });

    await refreshMinPrice(tx, cart.lines.map((line) => line.productId));
    // Un cadeau épuisé n'est PAS offert : le vendeur doit le dire au client.
    return { ...withPickupDay(order), notices: cart.notices };
  });
}
