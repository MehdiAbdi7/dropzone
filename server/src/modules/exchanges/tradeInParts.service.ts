import { prisma } from "../../config/db.js";
import { AppError } from "../../utils/AppError.js";
import { nameConflict } from "../parts/part.service.js";
import { weightedAveragePrice } from "../parts/partMath.js";
import { insufficientStock, lockPartRow } from "../repairs/repairStock.js";
import type { DismantleInput } from "./exchange.schema.js";

// Les pièces d'une reprise (atelier, étape 6, cahier §8). Chaque geste se fait dans UNE transaction, la reprise
// verrouillée d'abord (`FOR UPDATE`, comme `publishTradeIn`), puis ses pièces par numéro croissant : deux gestes en
// même temps passent l'un après l'autre, et deux fiches qui veulent les mêmes pièces ne s'attendent pas en rond.

type TradeInLock = { device_model_id: number; price: number; repair_cost: number; listed_at: Date | null };

async function lockTradeIn(tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0], id: number): Promise<TradeInLock> {
  const [row] = await tx.$queryRaw<TradeInLock[]>`SELECT device_model_id, price, repair_cost, listed_at FROM trade_ins WHERE id = ${id} FOR UPDATE`;
  if (!row) {
    throw new AppError(404, "Reprise introuvable");
  }
  return row;
}

// Démonter une reprise à 0 DA pour pièces : l'appareil en panne n'est plus réparable, on récupère ce qui sert. Les
// pièces entrent au stock à 0 DA l'unité (le prix d'achat devient la moyenne pondérée), une pièce qui n'était pas dans
// la liste est créée pour l'appareil démonté, la reprise disparaît des
// Reprises, sa commande d'échange reste. Refusé pour une reprise payée au client (son prix de reprise disparaîtrait
// du bénéfice sans trace : elle se répare puis se revend), déjà remise en état ou déjà en vente.
export async function dismantleTradeIn(id: number, parts: DismantleInput["parts"], userId: number) {
  // `nameConflict` : un nom de pièce déjà pris devient un message clair, et la transaction entière est annulée.
  return nameConflict(() => prisma.$transaction(async (tx) => {
    const tradeIn = await lockTradeIn(tx, id);
    if (tradeIn.listed_at) {
      throw new AppError(409, "Cette reprise est déjà en vente : retirez l'occasion du catalogue d'abord");
    }
    if (tradeIn.price !== 0 || tradeIn.repair_cost !== 0) {
      throw new AppError(409, "Seule une reprise à 0 DA, sans remise en état commencée, se démonte pour pièces");
    }
    // Seul l'appareil en panne d'un remplacement sous garantie se démonte (cahier §14) : une reprise à 0 DA d'un échange
    // ordinaire, supprimée ensuite avec son échange, laisserait des pièces récupérées au stock sans appareil.
    const repair = await tx.repair.findFirst({ where: { replacementOrder: { tradeIns: { some: { id } } } }, select: { reference: true } });
    if (!repair) {
      throw new AppError(409, "Seul l'appareil en panne d'un remplacement sous garantie se démonte pour pièces");
    }
    const note = `Démontage de la reprise ${id} (réparation ${repair.reference})`;

    let added = 0;
    const movement = (partId: number, quantity: number, stockAfter: number) =>
      tx.partMovement.create({ data: { partId, kind: "salvage", delta: quantity, unitCost: 0, stockAfter, userId, tradeInId: id, note } });
    // Les pièces déjà au stock d'abord, par numéro croissant (l'ordre des verrous), puis les nouvelles.
    for (const line of parts.filter((line) => "partId" in line).sort((a, b) => a.partId - b.partId)) {
      const part = await lockPartRow(tx, line.partId);
      const stock = part.stock + line.quantity;
      await tx.part.update({
        where: { id: part.id },
        data: { stock, purchasePrice: weightedAveragePrice({ stock: part.stock, price: part.purchasePrice }, { quantity: line.quantity, unitCost: 0 }) },
      });
      await movement(part.id, line.quantity, stock);
      added += line.quantity;
    }
    for (const { quantity, ...line } of parts.filter((line) => "name" in line)) {
      const part = await tx.part.create({
        data: { ...line, purchasePrice: 0, stock: quantity, compatibleModels: { connect: { id: tradeIn.device_model_id } } },
        select: { id: true },
      });
      await movement(part.id, quantity, quantity);
      added += quantity;
    }
    await tx.tradeIn.delete({ where: { id } });
    return { id, added };
  }));
}

// Utiliser une pièce du stock pour remettre une reprise en état : la pièce sort du stock et son prix d'achat s'ajoute aux
// frais de remise en état, donc au prix d'achat de l'affaire une fois en vente (`publishTradeIn`). Refusé, en nommant la
// pièce, si le stock ne suffit pas.
export async function useTradeInPart(id: number, input: { partId: number; quantity: number }, userId: number) {
  return prisma.$transaction(async (tx) => {
    const tradeIn = await lockTradeIn(tx, id);
    if (tradeIn.listed_at) {
      throw new AppError(409, "Cette reprise est déjà en vente : la remise en état est terminée");
    }
    const part = await lockPartRow(tx, input.partId);
    if (part.stock < input.quantity) {
      throw insufficientStock(part.name, part.stock, input.quantity);
    }
    const stock = part.stock - input.quantity;
    await tx.part.update({ where: { id: part.id }, data: { stock } });
    await tx.partMovement.create({
      data: { partId: part.id, kind: "trade_in_use", delta: -input.quantity, unitCost: part.purchasePrice, stockAfter: stock, userId, tradeInId: id, note: `Remise en état de la reprise ${id}` },
    });
    const repairCost = tradeIn.repair_cost + input.quantity * part.purchasePrice;
    await tx.tradeIn.update({ where: { id }, data: { repairCost } });
    return { id, repairCost };
  });
}
