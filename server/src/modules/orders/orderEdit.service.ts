import { ofOrigin } from "../products/variantOrigins.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { receivedDevice } from "../exchanges/received.js";
import { prisma, type Tx } from "../../config/db.js";
import type { OrderStatus, PaymentMethod } from "../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import { algiersDate } from "../../utils/algiersTime.js";
import { ensureCashDay } from "../cash/cash.service.js";
import { buildConditionReport, refreshMinPrice } from "../products/product.service.js";
import type { EditOrderInput } from "./order.schema.js";
import { lockOrder } from "./orderLock.js";
import { correctionMovements, describeEdit, groupThousands, stockDeltas } from "./orderMath.js";
import { restockItems } from "./reservations.js";
import { refuseIfReplacement } from "../repairs/replacementGuard.js";
import { forUnit, ownerReferences, perUnit, returnVariantStock, takeVariantStock } from "../products/variantUnits.js";

// Modifier et supprimer une commande après coup (15/11, lot 2). Deux règles tiennent tout :
//  - le stock et l'argent suivent : la différence de stock est appliquée, et l'argent déjà
//    encaissé est corrigé par des mouvements `correction` écrits à la date d'AUJOURD'HUI. Une
//    caisse fermée n'est jamais réécrite : c'est pourquoi toute correction d'argent exige la
//    journée de caisse d'aujourd'hui ouverte ;
//  - une trace reste dans `order_events` (qui, quoi, de combien), même après une suppression.

const METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: "Espèces",
  baridimob: "BaridiMob",
  ccp: "CCP",
  card: "Carte",
  transfer: "Virement",
};

// Sous la limite d'un entier de 32 bits (2 147 483 647), avec de la marge pour les sommes.
const MAX_TOTAL = 2_000_000_000;

const asDay = (now: Date) => new Date(`${algiersDate(now)}T00:00:00Z`);

// Les états où le stock de la commande est déjà revenu (annulée, retraits expirés, colis retourné).
const STOCK_ALREADY_RETURNED: OrderStatus[] = ["cancelled", "expired", "returned"];

// Ce que le journal a déjà reçu pour la commande, par moyen de paiement (corrections comprises).
// `hasPayment` : la commande a été payée un jour (un mouvement qui n'est pas une correction),
// même si une correction a ramené son net à 0 DA. C'est lui qui dit « payée », pas le net : sinon
// une commande ramenée à 0 puis remise à son prix passerait pour « pas encore payée » et son
// argent ne serait jamais réécrit.
async function paidByMethod(tx: Tx, orderId: number) {
  // Les frais de retour (17/11) sont une perte de DropZone, pas de l'argent du client : ils ne
  // sont jamais « payés » ni remboursés, supprimer la commande ne les efface pas.
  const movements = await tx.moneyMovement.findMany({
    where: { orderId, kind: { not: "return_fee" } },
    select: { method: true, amount: true, kind: true },
  });
  const paid: Partial<Record<PaymentMethod, number>> = {};
  for (const movement of movements) {
    paid[movement.method] = (paid[movement.method] ?? 0) + movement.amount;
  }
  return {
    paid,
    total: movements.reduce((sum, movement) => sum + movement.amount, 0),
    hasPayment: movements.some((movement) => movement.kind !== "correction"),
  };
}

// Le moyen qui porte le plus d'argent : celui qu'on garde si l'admin n'en choisit pas un autre.
function mainMethod(paid: Partial<Record<PaymentMethod, number>>): PaymentMethod {
  const entries = Object.entries(paid) as [PaymentMethod, number][];
  return entries.reduce((best, entry) => (entry[1] > best[1] ? entry : best), entries[0])[0];
}

export async function editOrder(id: number, input: EditOrderInput, userId: number, now: Date = new Date()) {
  return prisma.$transaction(async (tx) => {
    await lockOrder(tx, id);
    await refuseIfReplacement(tx, id);
    const order = await tx.order.findUniqueOrThrow({ where: { id }, include: { items: { orderBy: { id: "asc" } } } });
    // Un échange lie un téléphone donné, un téléphone repris et une différence d'argent : modifier
    // l'un fausserait les autres (lot 5). L'admin le supprime et le refait.
    if (order.type === "exchange") {
      throw new AppError(409, "Un échange ne se modifie pas : supprimez-le et refaites-le");
    }
    // Annulée, expirée ou retournée : le stock est déjà rendu, modifier les lignes le fausserait.
    if (STOCK_ALREADY_RETURNED.includes(order.status)) {
      throw new AppError(409, "Une commande annulée, expirée ou retournée ne peut plus être modifiée");
    }

    const gifts = order.items.filter((item) => item.isGift);
    const paying = order.items.filter((item) => !item.isGift);

    // 1. Les lignes demandées : une existante (id) ou un nouvel article (reference).
    const keptIds = new Set<number>();
    const newLines: { reference: string; quantity: number; unitPrice: number }[] = [];
    for (const line of input.lines) {
      if ("id" in line) {
        if (!paying.some((item) => item.id === line.id) || keptIds.has(line.id)) {
          throw new AppError(400, "Une ligne de la commande est inconnue ou en double");
        }
        keptIds.add(line.id);
      } else {
        newLines.push(line);
      }
    }
    const references = [...paying.filter((item) => keptIds.has(item.id)).map((item) => item.reference), ...newLines.map((line) => line.reference)];
    if (new Set(references).size !== references.length) {
      throw new AppError(400, "Un article ne peut figurer qu'une fois dans la commande");
    }
    // Retirer un article puis le rajouter par son référence effacerait sa ligne et son prix d'achat copié
    // à la vente (le bénéfice passé changerait) : on garde sa ligne et on en change la quantité ou le prix.
    const alreadyThere = paying.find((item) => newLines.some((line) => line.reference === item.reference));
    if (alreadyThere) {
      throw new AppError(
        400,
        `« ${alreadyThere.name} » est déjà dans la commande : gardez sa ligne et changez sa quantité ou son prix`,
      );
    }

    // 2. Une commande avec des cadeaux ne change ni d'articles ni de quantités (décision du lot 2).
    if (gifts.length > 0) {
      const sameLines =
        newLines.length === 0 &&
        keptIds.size === paying.length &&
        input.lines.every((line) => "id" in line && paying.find((item) => item.id === line.id)?.quantity === line.quantity);
      if (!sameLines) {
        throw new AppError(409, "Cette commande contient des cadeaux : supprimez-la et refaites-la pour changer ses articles");
      }
    }

    // 3. Les nouveaux articles : fiche de la variante, prix d'achat du moment.
    const owners = await ownerReferences(tx, newLines.map((line) => line.reference));
    const variants = await tx.productVariant.findMany({
      where: { reference: { in: [...owners.values()] } },
      include: { product: { select: { id: true, name: true } } },
    });
    const found = new Map(variants.map((variant) => [variant.reference, variant]));
    const byReference = new Map([...owners].flatMap(([reference, owner]) => (found.has(owner) ? [[reference, found.get(owner)!] as const] : [])));
    for (const line of newLines) {
      if (!byReference.has(line.reference)) throw new AppError(400, `Article inconnu : ${line.reference}`);
    }

    // 4. L'état d'après, ligne par ligne.
    const requested = new Map(input.lines.filter((line) => "id" in line).map((line) => [(line as { id: number }).id, line]));
    const after = [
      ...paying
        .filter((item) => keptIds.has(item.id))
        .map((item) => {
          const line = requested.get(item.id)!;
          return { reference: item.reference, name: item.name, quantity: line.quantity, unitPrice: line.unitPrice };
        }),
      ...newLines.map((line) => ({
        reference: line.reference,
        name: byReference.get(line.reference)!.product.name,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
      })),
    ];
    const before = paying.map((item) => ({ reference: item.reference, name: item.name, quantity: item.quantity, unitPrice: item.unitPrice }));

    // 5. Ce qui change vraiment (rien : on n'écrit rien, pas même une trace).
    const phrases = describeEdit(before, after);
    const coordinates: Record<string, string | null> = {};
    if (input.fullName !== undefined && input.fullName !== order.fullName) {
      phrases.push(`Nom : ${order.fullName} → ${input.fullName}`);
      coordinates.fullName = input.fullName;
    }
    if (input.phone !== undefined && input.phone !== order.phone) {
      phrases.push(`Téléphone : ${order.phone} → ${input.phone}`);
      coordinates.phone = input.phone;
    }
    if (input.note !== undefined && (input.note || null) !== order.note) {
      phrases.push("Remarque modifiée");
      coordinates.note = input.note || null;
    }

    // 6. L'argent : seulement ce qui a déjà été encaissé.
    const money = await paidByMethod(tx, id);
    if (input.method && !money.hasPayment) {
      throw new AppError(400, "Cette commande n'a pas encore été payée : il n'y a pas de moyen de paiement à changer");
    }
    const subtotal = after.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
    const total = subtotal + order.shippingFee;
    // Les montants sont des entiers de 32 bits dans la base : au-delà, PostgreSQL répondrait 500.
    if (total > MAX_TOTAL) {
      throw new AppError(400, "Le total de la commande est trop élevé");
    }
    let corrections: { method: PaymentMethod; amount: number }[] = [];
    // Une réservation qui n'a reçu que son avance (18/11) n'est pas payée en entier : rien à corriger vers le total.
    if (money.hasPayment && order.status !== "reserved") {
      const method = input.method ?? mainMethod(money.paid);
      corrections = correctionMovements(money.paid, total, method);
      if (input.method && input.method !== mainMethod(money.paid)) {
        phrases.push(`Moyen de paiement : ${METHOD_LABELS[mainMethod(money.paid)]} → ${METHOD_LABELS[input.method]}`);
      }
    }
    if (phrases.length === 0 && corrections.length === 0) {
      return { id, total: order.total, status: order.status };
    }
    // L'argent d'une livraison n'est jamais dans le tiroir : la corriger n'exige pas de caisse ouverte.
    if (corrections.length > 0 && order.type !== "delivery") {
      await ensureCashDay(tx, now);
    }

    // 7. Le stock : toujours dans le même ordre (par référence) pour que deux transactions ne s'attendent pas.
    const deltas = stockDeltas(
      order.items.map((item) => ({ reference: item.reference, quantity: item.quantity })),
      [...after, ...gifts].map((line) => ({ reference: line.reference, quantity: line.quantity })),
    );
    const names = new Map([...order.items, ...after].map((line) => [line.reference, line.name]));
    const taken = new Map<string, string[]>();
    for (const [reference, delta] of [...deltas].sort(([a], [b]) => a.localeCompare(b))) {
      if (delta > 0) {
        const units = await takeVariantStock(tx, reference, delta);
        if (!units) {
          throw new AppError(409, `Il n'en reste pas assez de « ${names.get(reference)} » en stock`);
        }
        taken.set(reference, units);
      } else if (delta < 0) {
        await returnVariantStock(tx, reference, -delta);
      }
    }

    // 8. Les lignes : retirées, mises à jour (le prix d'achat copié ne bouge pas), ajoutées.
    await tx.orderItem.deleteMany({ where: { orderId: id, isGift: false, id: { notIn: [...keptIds] } } });
    for (const item of paying.filter((candidate) => keptIds.has(candidate.id))) {
      const line = requested.get(item.id)!;
      // Un prix changé : le prix catalogue est gardé (l'ancien prix accordé d'une commande d'avant le
      // lot 3 devient le catalogue) et on retient qui l'a changé (lot 3).
      const priceChanged = line.unitPrice !== item.unitPrice;
      // Des appareils en plus sur une ligne : chacun aura la sienne, avec sa référence (plus bas).
      const extra = taken.get(item.reference) ?? [];
      if (extra.length > 0) {
        const { id: _id, ...copy } = item;
        await tx.orderItem.createMany({
          data: extra.map((reference) => forUnit({ ...copy, options: copy.options ?? {}, unitPrice: line.unitPrice }, reference)),
        });
      }
      await tx.orderItem.update({
        where: { id: item.id },
        data: {
          quantity: line.quantity - extra.length,
          unitPrice: line.unitPrice,
          ...(priceChanged ? { listPrice: item.listPrice ?? item.unitPrice, grantedById: userId } : {}),
        },
      });
    }
    for (const line of newLines) {
      const found = byReference.get(line.reference)!;
      const unit = await tx.variantUnit.findUnique({ where: { reference: line.reference }, select: { origin: true } });
      const variant = ofOrigin(found, unit?.origin);
      const data = {
          orderId: id,
          productId: variant.product.id,
          reference: line.reference,
          name: variant.product.name,
          options: variant.options ?? {},
          condition: variant.condition,
          conditionReport: buildConditionReport(variant),
          warrantyMonths: variant.warrantyMonths,
          unitPrice: line.unitPrice,
          // Un article ajouté : son prix catalogue est celui de la variante ; l'auteur est retenu
          // quand le prix accordé en diffère (lot 3).
          listPrice: variant.price,
          grantedById: line.unitPrice !== variant.price ? userId : null,
          quantity: line.quantity,
          unitCost: variant.purchasePrice,
      };
      await tx.orderItem.createMany({ data: perUnit([data], [taken.get(line.reference) ?? []]) });
    }
    await tx.order.update({ where: { id }, data: { ...coordinates, subtotal, total } });

    // 9. L'argent corrigé et la trace.
    for (const movement of corrections) {
      await tx.moneyMovement.create({
        data: {
          businessDate: asDay(now),
          amount: movement.amount,
          method: movement.method,
          kind: "correction",
          orderType: order.type,
          orderId: id,
          userId,
          note: `Modification de la commande n° ${order.reference}`,
        },
      });
    }
    await tx.orderEvent.create({
      data: {
        kind: "edited",
        orderId: id,
        orderType: order.type,
        orderNumber: order.number,
        reference: order.reference,
        userId,
        summary: phrases.join(" ; "),
        amountDelta: total - order.total,
      },
    });
    await refreshMinPrice(tx, [...order.items.map((item) => item.productId), ...variants.map((variant) => variant.product.id)]);
    return { id, total, status: order.status };
  });
}


// Supprimer une commande : le verrou de la ligne décide qui gagne si deux clics arrivent
// ensemble (le second ne trouve plus rien : 404). Le stock se rend sauf si la commande avait
// déjà été annulée ou avait expiré (elle l'a déjà rendu). L'argent déjà encaissé est rendu par
// un mouvement négatif du jour, par moyen de paiement ; la trace garde de quoi retrouver la
// commande (numéro, client, total) puisque la commande elle-même disparaît.
export async function deleteOrder(id: number, userId: number, now: Date = new Date()) {
  return prisma.$transaction((tx) => deleteOrderIn(tx, id, userId, now));
}

// La même suppression dans une transaction déjà ouverte : un client s'efface avec toutes ses commandes ou pas du tout.
export async function deleteOrderIn(tx: Prisma.TransactionClient, id: number, userId: number, now: Date = new Date()) {
  await lockOrder(tx, id);
  await refuseIfReplacement(tx, id);
  const order = await tx.order.findUniqueOrThrow({ where: { id }, include: { items: true } });
  // La reprise d'un échange disparaît avec lui (cascade), sauf si son affaire existe encore dans le
  // catalogue (en vente, ou déjà vendue) : la supprimer à la place de l'admin serait une surprise.
  // Une affaire retirée du catalogue ne bloque plus.
  if (order.type === "exchange") {
    // Démontée pour pièces (14/12) : les pièces sont au stock et la perte est comptée, l'échange reste.
    if (await tx.tradeIn.findFirst({ where: { orderId: id, dismantledAt: { not: null } }, select: { id: true } })) {
      throw new AppError(409, "Une reprise de cet échange a été démontée pour pièces : l'échange ne se supprime plus");
    }
    // Plusieurs téléphones repris possibles (30/11) : un seul encore en vente suffit à bloquer.
    const tradeIns = await tx.tradeIn.findMany({ where: { orderId: id, listedVariantId: { not: null } }, select: { listedVariantId: true } });
    const stillListed = await tx.productVariant.findFirst({
      where: { id: { in: tradeIns.map((tradeIn) => tradeIn.listedVariantId!) } },
      select: { id: true },
    });
    if (stillListed) {
      throw new AppError(
        409,
        "Une reprise de cet échange est déjà en vente : retirez l'occasion du catalogue avant de supprimer l'échange",
      );
    }
  }
  const money = await paidByMethod(tx, id);
  const refunds = (Object.entries(money.paid) as [PaymentMethod, number][]).filter(([, amount]) => amount !== 0);
  if (refunds.length > 0 && order.type !== "delivery") {
    await ensureCashDay(tx, now);
  }

  if (!STOCK_ALREADY_RETURNED.includes(order.status)) {
    await restockItems(tx, order.items);
  }
  for (const [method, amount] of refunds) {
    await tx.moneyMovement.create({
      data: {
        businessDate: asDay(now),
        amount: -amount,
        method,
        kind: "correction",
        orderType: order.type,
        orderId: id,
        userId,
        note: `Suppression de la commande n° ${order.reference}`,
      },
    });
  }
  // La reprise part avec la commande (cascade) : la trace garde l'appareil repris et son prix.
  const taken = await tx.tradeIn.findMany({ where: { orderId: id }, orderBy: { id: "asc" }, include: { deviceModel: { select: { brand: true, name: true } } } });
  const takenText = taken.map((tradeIn) => {
    const { color, options } = receivedDevice(tradeIn);
    return `, repris : ${[tradeIn.deviceModel.brand, tradeIn.deviceModel.name, color, ...Object.values(options ?? {})].join(" ")} à ${groupThousands(tradeIn.price)} DA`;
  });
  await tx.order.delete({ where: { id } });
  await tx.orderEvent.create({
    data: {
      kind: "deleted",
      orderId: id,
      orderType: order.type,
      orderNumber: order.number,
      reference: order.reference,
      userId,
      summary: `Commande supprimée : ${order.fullName}, ${groupThousands(order.total)} DA, ${order.items.length} ligne(s)${takenText.join("")}`,
      amountDelta: -money.total,
    },
  });
  return { id, refunded: money.total };
}
