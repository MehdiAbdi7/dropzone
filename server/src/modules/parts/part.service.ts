import { prisma } from "../../config/db.js";
import { Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import type { PartBody, PartPatch } from "./part.schema.js";
import { weightedAveragePrice } from "./partMath.js";

// Les pièces de l'atelier (18/11, étape 1) : un stock avec son journal. Le stock ne change que par un
// arrivage ou une correction, chacun dans UNE transaction sur la ligne verrouillée : deux arrivages en même
// temps s'additionnent au lieu de s'écraser, et chaque mouvement garde le stock juste après lui.
const PART = {
  id: true,
  name: true,
  categoryId: true,
  purchasePrice: true,
  salePrice: true,
  stock: true,
  salvaged: true,
  compatible: true,
  batteryHealth: true,
  createdAt: true,
  updatedAt: true,
  compatibleModels: { select: { id: true }, orderBy: { id: "asc" } },
} as const;

// La pièce telle qu'elle est envoyée : les numéros des modèles, sans les objets.
function toPart({ compatibleModels, ...part }: Prisma.PartGetPayload<{ select: typeof PART }>) {
  return { ...part, modelIds: compatibleModels.map((model) => model.id) };
}

const refs = (ids: number[]) => ids.map((id) => ({ id }));

// Sans accents ni majuscules : « écran » trouve « Écran iPhone 13 ». La liste est courte, le filtre se fait
// ici plutôt qu'en SQL.
const normalize = (text: string) => text.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");

// L'index unique `lower(btrim(name))` de la migration refuse deux pièces au même nom, et la clé étrangère refuse une
// catégorie qui n'existe pas ; Prisma refuse de lier un modèle inconnu : les erreurs de la base deviennent un message
// qui dit quoi faire.
export async function nameConflict<T>(action: () => Promise<T>): Promise<T> {
  try {
    return await action();
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") throw new AppError(409, "Une pièce porte déjà ce nom avec le même état");
      if (error.code === "P2003") throw new AppError(400, "Cette catégorie n'existe pas");
      if (error.code === "P2025") throw new AppError(400, "Ce modèle n'existe pas");
    }
    throw error;
  }
}

export async function listParts(q: string) {
  const parts = await prisma.part.findMany({ select: PART });
  const needle = normalize(q.trim());
  return parts
    .filter((part) => normalize(part.name).includes(needle))
    .sort((a, b) => normalize(a.name).localeCompare(normalize(b.name)))
    .map(toPart);
}

export async function createPart(input: PartBody, userId: number) {
  const { stock = 0, modelIds = [], ...data } = input;
  return nameConflict(() =>
    prisma.$transaction(async (tx) => {
      const part = await tx.part.create({ data: { ...data, stock, compatibleModels: { connect: refs(modelIds) } }, select: PART });
      if (stock > 0) {
        await tx.partMovement.create({
          data: { partId: part.id, kind: "arrival", delta: stock, unitCost: data.purchasePrice, stockAfter: stock, userId },
        });
      }
      return toPart(part);
    }),
  );
}

export async function updatePart(id: number, input: PartPatch) {
  const exists = await prisma.part.findUnique({ where: { id }, select: { id: true } });
  if (!exists) {
    throw new AppError(404, "Pièce introuvable");
  }
  const { modelIds, ...data } = input;
  const compatibleModels = modelIds ? { set: refs(modelIds) } : undefined;
  return nameConflict(async () => toPart(await prisma.part.update({ where: { id }, data: { ...data, compatibleModels }, select: PART })));
}

// Verrouille la ligne de la pièce jusqu'à la fin de la transaction et rend son état d'avant.
async function lockPart(tx: Prisma.TransactionClient, id: number) {
  const [row] = await tx.$queryRaw<{ stock: number; purchase_price: number }[]>`
    SELECT stock, purchase_price FROM parts WHERE id = ${id} FOR UPDATE`;
  if (!row) {
    throw new AppError(404, "Pièce introuvable");
  }
  return { stock: row.stock, purchasePrice: row.purchase_price };
}

// Supprimer une pièce (15/12) : seulement si aucune réparation ne l'a utilisée, sinon la fiche du client perdrait sa
// trace. Son journal part avec elle : ces mouvements ne comptent dans aucun chiffre d'argent. `lockPart` d'abord : une
// réparation qui la prendrait au même moment attend.
export async function deletePart(id: number) {
  await prisma.$transaction(async (tx) => {
    await lockPart(tx, id);
    const used = await tx.repairPart.count({ where: { partId: id } });
    if (used > 0) {
      throw new AppError(409, `Cette pièce est dans ${used} réparation${used > 1 ? "s" : ""} : elle ne peut pas être supprimée. Mets son stock à zéro, elle ira dans « Épuisées ».`);
    }
    await tx.partMovement.deleteMany({ where: { partId: id } });
    await tx.part.delete({ where: { id } });
  });
  return { ok: true as const };
}

export async function addArrival(id: number, input: { quantity: number; unitCost: number }, userId: number) {
  return prisma.$transaction(async (tx) => {
    const before = await lockPart(tx, id);
    const stock = before.stock + input.quantity;
    const part = await tx.part.update({
      where: { id },
      data: { stock, purchasePrice: weightedAveragePrice({ stock: before.stock, price: before.purchasePrice }, input) },
      select: PART,
    });
    await tx.partMovement.create({
      data: { partId: id, kind: "arrival", delta: input.quantity, unitCost: input.unitCost, stockAfter: stock, userId },
    });
    return toPart(part);
  });
}

export async function correctStock(id: number, input: { stock: number; note?: string }, userId: number) {
  return prisma.$transaction(async (tx) => {
    const before = await lockPart(tx, id);
    const delta = input.stock - before.stock;
    if (delta === 0) {
      throw new AppError(400, `Le stock est déjà de ${before.stock}`);
    }
    const part = await tx.part.update({ where: { id }, data: { stock: input.stock }, select: PART });
    await tx.partMovement.create({
      data: { partId: id, kind: "correction", delta, stockAfter: input.stock, userId, note: input.note || null },
    });
    return toPart(part);
  });
}

// Les 100 derniers mouvements, du plus récent au plus ancien.
export async function listMovements(id: number) {
  const exists = await prisma.part.findUnique({ where: { id }, select: { id: true } });
  if (!exists) {
    throw new AppError(404, "Pièce introuvable");
  }
  return prisma.partMovement.findMany({
    where: { partId: id },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 100,
    select: { id: true, createdAt: true, kind: true, delta: true, unitCost: true, stockAfter: true, note: true, userId: true },
  });
}
