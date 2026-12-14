import { prisma } from "../../config/db.js";
import { algiersDate } from "../../utils/algiersTime.js";
import { AppError } from "../../utils/AppError.js";
import { nameConflict } from "../parts/part.service.js";
import { weightedAveragePrice } from "../parts/partMath.js";
import { insufficientStock, lockPartRow } from "../repairs/repairStock.js";
import type { DismantleInput, UseTradeInPartInput } from "./exchange.schema.js";

// Les pièces d'une reprise (atelier, étape 6, refait le 14/12). Chaque geste se fait dans UNE transaction, la reprise
// verrouillée d'abord (`FOR UPDATE`, comme `publishTradeIn`), puis ses pièces dans un ordre fixe : deux gestes en même
// temps passent l'un après l'autre, et deux fiches qui veulent les mêmes pièces ne s'attendent pas en rond.

type TradeInLock = { device_model_id: number; price: number; repair_cost: number; listed_at: Date | null; dismantled_at: Date | null; sheet: Sheet };
type Sheet = { replacedParts?: string[]; compatibleParts?: string[]; batteryHealth?: number | null };

async function lockTradeIn(tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0], id: number): Promise<TradeInLock> {
  const [row] = await tx.$queryRaw<TradeInLock[]>`
    SELECT device_model_id, price, repair_cost, listed_at, dismantled_at, sheet FROM trade_ins WHERE id = ${id} FOR UPDATE`;
  if (!row) {
    throw new AppError(404, "Reprise introuvable");
  }
  if (row.dismantled_at) {
    throw new AppError(409, "Cette reprise a été démontée pour pièces");
  }
  return row;
}

// Démonter une reprise : on en tire des pièces, chacune à son prix d'achat habituel. Ce que l'appareil a coûté (reprise +
// pièces et remise en état) moins cette somme est une PERTE, retranchée du bénéfice du jour ; la caisse ne bouge pas. Des
// pièces qui vaudraient plus que l'appareil sont refusées : un gain n'existe qu'à la vente. La reprise quitte la liste
// mais reste dans la base, avec son échange.
export async function dismantleTradeIn(id: number, parts: DismantleInput["parts"], userId: number, now: Date = new Date()) {
  // `nameConflict` : une ligne créée entre-temps par quelqu'un d'autre devient un message clair, tout est annulé.
  return nameConflict(() =>
    prisma.$transaction(async (tx) => {
      const tradeIn = await lockTradeIn(tx, id);
      if (tradeIn.listed_at) {
        throw new AppError(409, "Cette reprise est déjà en vente : retirez l'occasion du catalogue d'abord");
      }
      const recovered = parts.reduce((sum, line) => sum + line.quantity * line.unitCost, 0);
      const loss = tradeIn.price + tradeIn.repair_cost - recovered;
      if (loss < 0) {
        throw new AppError(409, "Les pièces dépassent ce que l'appareil a coûté au magasin : baisse leurs prix d'achat");
      }

      let added = 0;
      const key = (line: DismantleInput["parts"][number]) => `${line.name.toLowerCase()}|${line.compatible}|${line.batteryHealth}`;
      for (const line of [...parts].sort((a, b) => key(a).localeCompare(key(b)))) {
        const { quantity, unitCost, name, categoryId, salePrice, compatible, batteryHealth } = line;
        const [found] = await tx.$queryRaw<{ id: number; stock: number; purchase_price: number }[]>`
          SELECT id, stock, purchase_price FROM parts
          WHERE lower(btrim(name)) = lower(${name}) AND salvaged AND compatible = ${compatible}
            AND COALESCE(battery_health, -1) = ${batteryHealth ?? -1}
          FOR UPDATE`;
        // Les appareils : celui qu'on démonte, et ceux que la même pièce connaît déjà sous un autre état.
        const known = await tx.part.findMany({ where: { name: { equals: name, mode: "insensitive" } }, select: { compatibleModels: { select: { id: true } } } });
        const connect = [...new Set([tradeIn.device_model_id, ...known.flatMap((part) => part.compatibleModels.map((model) => model.id))])].map((modelId) => ({ id: modelId }));
        const stock = (found?.stock ?? 0) + quantity;
        const purchasePrice = weightedAveragePrice({ stock: found?.stock ?? 0, price: found?.purchase_price ?? 0 }, { quantity, unitCost });
        const data = { stock, purchasePrice, salePrice, compatibleModels: { connect } };
        const part = found
          ? await tx.part.update({ where: { id: found.id }, data, select: { id: true } })
          : await tx.part.create({ data: { ...data, name, categoryId, salvaged: true, compatible, batteryHealth }, select: { id: true } });
        await tx.partMovement.create({
          data: { partId: part.id, kind: "salvage", delta: quantity, unitCost, stockAfter: stock, userId, tradeInId: id, note: `Démontage de la reprise ${id}` },
        });
        added += quantity;
      }
      await tx.tradeIn.update({ where: { id }, data: { dismantledAt: now, dismantledOn: new Date(algiersDate(now)), dismantleLoss: loss } });
      return { id, added };
    }),
  );
}

// Utiliser une pièce du stock pour remettre une reprise en état : la pièce sort du stock et son prix d'achat s'ajoute aux
// frais de remise en état, donc au prix d'achat de l'affaire une fois en vente (`publishTradeIn`). Refusé, en nommant la
// pièce, si le stock ne suffit pas.
export async function useTradeInPart(id: number, input: UseTradeInPartInput, userId: number) {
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
    const sheet = input.replacedPart ? sheetWithPart(tradeIn.sheet, input.replacedPart, part) : undefined;
    await tx.tradeIn.update({ where: { id }, data: { repairCost, sheet } });
    return { id, repairCost };
  });
}

// La fiche d'état après la pose (14/12) : la pièce est dite remplacée, compatible ou d'origine selon la pièce posée. Pour
// une batterie, la santé devient celle de la pièce (100 % pour une neuve sans pourcentage ; inchangée pour une récupérée
// dont on ne le connaît pas).
function sheetWithPart(sheet: Sheet, label: string, part: { salvaged: boolean; compatible: boolean; batteryHealth: number | null }) {
  const others = (list: string[] | undefined) => (list ?? []).filter((item) => item !== label);
  const health = part.batteryHealth ?? (part.salvaged ? null : 100);
  return {
    ...sheet,
    replacedParts: [...others(sheet.replacedParts), label],
    compatibleParts: [...others(sheet.compatibleParts), ...(part.compatible ? [label] : [])],
    ...(label.toLowerCase().includes("batterie") && health !== null ? { batteryHealth: health } : {}),
  };
}
