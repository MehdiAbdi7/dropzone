import { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../config/db.js";
import { AppError } from "../../utils/AppError.js";
import { algiersDate } from "../../utils/algiersTime.js";
import { expenseTotals } from "./expenseTotals.js";
import type { CreateCategory, CreateExpense, UpdateCategory, UpdateExpense } from "./expenses.schema.js";

const asDate = (value: string) => new Date(`${value}T00:00:00Z`);
const isoDay = (value: Date) => value.toISOString().slice(0, 10);
const fr = (iso: string) => iso.split("-").reverse().join("/");
// « 5 000 DA » : une espace simple, pas celle (insécable étroite) que choisit `toLocaleString`, difficile à relire dans une trace.
const da = (value: number) => `${String(value).replace(/\B(?=(\d{3})+(?!\d))/g, " ")} DA`;

// ---------- Les catégories ----------

// `expenseCount` (13/12) : combien de dépenses (annulées comprises) la catégorie porte, pour dire à l'admin ce que sa suppression emporte.
export async function listCategories() {
  const categories = await prisma.expenseCategory.findMany({
    orderBy: [{ archivedAt: { sort: "asc", nulls: "first" } }, { name: "asc" }],
    include: { _count: { select: { expenses: true } } },
  });
  return categories.map(({ _count, ...category }) => ({ ...category, expenseCount: _count.expenses }));
}

// Deux catégories du même nom : la base refuse (unique), on traduit en phrase. Une charge fixe n'est jamais un achat de marchandise.
async function saveCategory<T>(action: () => Promise<T>): Promise<T> {
  try {
    return await action();
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw new AppError(409, "Une catégorie porte déjà ce nom");
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") throw new AppError(404, "Catégorie introuvable");
    throw error;
  }
}

// Un achat de marchandise ne revient pas à date fixe : l'un exclut l'autre (la base le vérifie aussi).
function assertNotGoodsAndFixed(isGoods: boolean, fixedAmount: number | null) {
  if (isGoods && fixedAmount !== null) throw new AppError(400, "Un achat de marchandise ne peut pas être une charge fixe");
}

export const createCategory = (input: CreateCategory) => {
  assertNotGoodsAndFixed(input.isGoods, input.fixedAmount);
  return saveCategory(() =>
    prisma.expenseCategory.create({ data: { name: input.name, isGoods: input.isGoods, fixedAmount: input.fixedAmount, fixedPeriod: input.fixedPeriod } }),
  );
};

export async function updateCategory(id: number, input: UpdateCategory) {
  const { archived, ...fields } = input;
  const current = await prisma.expenseCategory.findUnique({ where: { id } });
  if (!current) throw new AppError(404, "Catégorie introuvable");
  const fixedAmount = fields.fixedAmount === undefined ? current.fixedAmount : fields.fixedAmount;
  const fixedPeriod = fields.fixedPeriod === undefined ? current.fixedPeriod : fields.fixedPeriod;
  assertNotGoodsAndFixed(fields.isGoods ?? current.isGoods, fixedAmount);
  // Le montant et la périodicité vont ensemble, aussi après un changement partiel.
  if ((fixedAmount === null) !== (fixedPeriod === null)) throw new AppError(400, "Une charge fixe a son montant habituel ET sa périodicité");
  return saveCategory(() =>
    prisma.expenseCategory.update({
      where: { id },
      data: { ...fields, ...(archived === undefined ? {} : { archivedAt: archived ? new Date() : null }) },
    }),
  );
}

// Supprime une catégorie pour de bon (12/12, demande du patron : l'archivage ne la retirait jamais de la liste). Sans `force`,
// seulement une catégorie sans aucune dépense, annulées comprises. Avec `force` (13/12, demande du patron : la main totale
// pour l'admin), la catégorie part AVEC toutes ses dépenses, dans une seule transaction : le bénéfice de l'historique en est
// recalculé. L'écran dit combien de dépenses sont emportées avant de confirmer.
export async function deleteCategory(id: number, force = false) {
  const category = await prisma.expenseCategory.findUnique({ where: { id }, select: { id: true, _count: { select: { expenses: true } } } });
  if (!category) throw new AppError(404, "Catégorie introuvable");
  const count = category._count.expenses;
  if (count > 0 && force) {
    await prisma.$transaction([prisma.expense.deleteMany({ where: { categoryId: id } }), prisma.expenseCategory.delete({ where: { id } })]);
    return { id, deletedExpenses: count };
  }
  if (count > 0) {
    throw new AppError(409, `Cette catégorie a ${count} dépense${count > 1 ? "s" : ""} (annulées comprises) : archive-la au lieu de la supprimer`);
  }
  // Une dépense saisie entre la lecture et l'effacement : la base (Restrict) refuse, on le dit de la même façon.
  try {
    await prisma.expenseCategory.delete({ where: { id } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      throw new AppError(409, "Cette catégorie vient de recevoir une dépense : archive-la au lieu de la supprimer");
    }
    throw error;
  }
  return { id, deletedExpenses: 0 };
}

// ---------- Les dépenses ----------

type ExpenseWithCategory = Prisma.ExpenseGetPayload<{ include: { category: true; changes: true } }>;

function present(expense: ExpenseWithCategory, names: Map<number, string>) {
  return {
    id: expense.id,
    categoryId: expense.categoryId,
    categoryName: expense.category.name,
    isGoods: expense.category.isGoods,
    description: expense.description,
    amount: expense.amount,
    spentOn: isoDay(expense.spentOn),
    note: expense.note,
    chargePeriod: expense.chargePeriod,
    createdAt: expense.createdAt,
    voidedAt: expense.voidedAt,
    voidReason: expense.voidReason,
    voidedByName: expense.voidedById ? (names.get(expense.voidedById) ?? null) : null,
    changes: expense.changes.map((change) => ({
      id: change.id,
      createdAt: change.createdAt,
      kind: change.kind,
      summary: change.summary,
      userName: change.userId ? (names.get(change.userId) ?? null) : null,
    })),
  };
}

// Les dépenses d'une période (jours inclus), les annulées comprises (barrées à l'écran), et leurs totaux.
export async function listExpenses(from: string, to: string) {
  const expenses = await prisma.expense.findMany({
    where: { spentOn: { gte: asDate(from), lte: asDate(to) } },
    include: { category: true, changes: { orderBy: { id: "asc" } } },
    orderBy: [{ spentOn: "desc" }, { id: "desc" }],
  });
  const userIds = [...new Set(expenses.flatMap((e) => [e.voidedById, ...e.changes.map((c) => c.userId)]).filter((id): id is number => id !== null))];
  const users = await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, firstName: true, lastName: true } });
  const names = new Map(users.map((user) => [user.id, `${user.firstName} ${user.lastName}`]));
  return {
    from,
    to,
    expenses: expenses.map((expense) => present(expense, names)),
    totals: expenseTotals(
      expenses.map((e) => ({ amount: e.amount, categoryId: e.categoryId, categoryName: e.category.name, isGoods: e.category.isGoods, voided: e.voidedAt !== null })),
    ),
  };
}

// Pas de dépense datée dans le futur : on enregistre ce qui est déjà payé.
function assertNotFuture(spentOn: string, now: Date) {
  if (spentOn > algiersDate(now)) throw new AppError(400, "Une dépense ne peut pas être datée dans le futur");
}

async function assertUsableCategory(categoryId: number) {
  const category = await prisma.expenseCategory.findUnique({ where: { id: categoryId } });
  if (!category) throw new AppError(404, "Catégorie introuvable");
  if (category.archivedAt) throw new AppError(409, "Cette catégorie est archivée");
  return category;
}

export async function createExpense(input: CreateExpense, userId: number, now: Date = new Date()) {
  assertNotFuture(input.spentOn, now);
  await assertUsableCategory(input.categoryId);
  return prisma.expense.create({
    data: { categoryId: input.categoryId, description: input.description, amount: input.amount, spentOn: asDate(input.spentOn), note: input.note, createdById: userId },
  });
}

// Corriger : la ligne change, une trace dit quoi (avant → après). Une dépense annulée ne se corrige plus.
export async function updateExpense(id: number, input: UpdateExpense, userId: number, now: Date = new Date()) {
  if (input.spentOn) assertNotFuture(input.spentOn, now);
  return prisma.$transaction(async (tx) => {
    const before = await tx.expense.findUnique({ where: { id }, include: { category: true } });
    if (!before) throw new AppError(404, "Dépense introuvable");
    if (before.voidedAt) throw new AppError(409, "Cette dépense est annulée");
    const newCategory = input.categoryId !== undefined && input.categoryId !== before.categoryId ? await tx.expenseCategory.findUnique({ where: { id: input.categoryId } }) : null;
    if (input.categoryId !== undefined && input.categoryId !== before.categoryId && (!newCategory || newCategory.archivedAt)) {
      throw new AppError(409, "Catégorie introuvable ou archivée");
    }
    const parts: string[] = [];
    if (input.amount !== undefined && input.amount !== before.amount) parts.push(`montant ${da(before.amount)} → ${da(input.amount)}`);
    if (input.spentOn !== undefined && input.spentOn !== isoDay(before.spentOn)) parts.push(`date ${fr(isoDay(before.spentOn))} → ${fr(input.spentOn)}`);
    if (input.description !== undefined && input.description !== before.description) parts.push(`description « ${before.description} » → « ${input.description} »`);
    if (newCategory) parts.push(`catégorie ${before.category.name} → ${newCategory.name}`);
    if (input.note !== undefined && input.note !== before.note) parts.push("note modifiée");
    if (parts.length === 0) return before;
    const updated = await tx.expense.update({
      where: { id },
      data: {
        ...(input.categoryId === undefined ? {} : { categoryId: input.categoryId }),
        ...(input.description === undefined ? {} : { description: input.description }),
        ...(input.amount === undefined ? {} : { amount: input.amount }),
        ...(input.spentOn === undefined ? {} : { spentOn: asDate(input.spentOn) }),
        ...(input.note === undefined ? {} : { note: input.note }),
      },
    });
    await tx.expenseChange.create({ data: { expenseId: id, userId, kind: "edited", summary: `Corrigée : ${parts.join(", ")}` } });
    return updated;
  });
}

// Supprime une dépense pour de bon (13/12, demande du patron : l'admin a la main totale sur la page), annulée ou non. Sa
// trace de corrections part avec elle (cascade). Une charge fixe cochée qu'on supprime se décoche : la case redevient libre.
export async function deleteExpense(id: number) {
  try {
    await prisma.expense.delete({ where: { id } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") throw new AppError(404, "Dépense introuvable");
    throw error;
  }
  return { id };
}

// Vide la liste d'une période d'un coup (13/12) : toutes les dépenses datées entre `from` et `to` (jours inclus), annulées
// comprises. Même effet que supprimer chaque ligne ; les catégories et les charges fixes ne bougent pas.
export async function deleteExpensesBetween(from: string, to: string) {
  const { count } = await prisma.expense.deleteMany({ where: { spentOn: { gte: asDate(from), lte: asDate(to) } } });
  return { deleted: count };
}

// Annuler : conditionnelle (`voidedAt: null`), comme la fermeture de caisse : seul celui qui fait passer la ligne de
// « comptée » à « annulée » écrit la trace, un double clic ne l'écrit pas deux fois.
export async function voidExpense(id: number, reason: string, userId: number) {
  return prisma.$transaction(async (tx) => {
    const result = await tx.expense.updateMany({ where: { id, voidedAt: null }, data: { voidedAt: new Date(), voidedById: userId, voidReason: reason } });
    if (result.count === 0) {
      const exists = await tx.expense.findUnique({ where: { id }, select: { id: true } });
      throw exists ? new AppError(409, "Cette dépense est déjà annulée") : new AppError(404, "Dépense introuvable");
    }
    await tx.expenseChange.create({ data: { expenseId: id, userId, kind: "voided", summary: `Annulée : ${reason}` } });
    return tx.expense.findUniqueOrThrow({ where: { id } });
  });
}

// ---------- Les charges fixes du mois et de l'année ----------

// « 2026-12 » est un mois, « 2026 » une année : la longueur du texte dit la périodicité.
const periodKind = (period: string): "month" | "year" => (period.length === 4 ? "year" : "month");

// Les charges fixes (catégories avec un montant et une périodicité, non archivées) d'une période, chacune avec la dépense qui
// la coche si elle existe : la case est cochée exactement quand une dépense non annulée porte cette période. Un mois ne
// liste que les charges mensuelles, une année que les annuelles.
export async function listCharges(period: string) {
  const [categories, paid] = await Promise.all([
    prisma.expenseCategory.findMany({ where: { fixedPeriod: periodKind(period), archivedAt: null }, orderBy: { name: "asc" } }),
    prisma.expense.findMany({ where: { chargePeriod: period, voidedAt: null } }),
  ]);
  const byCategory = new Map(paid.map((expense) => [expense.categoryId, expense]));
  return categories.map((category) => {
    const expense = byCategory.get(category.id);
    return {
      categoryId: category.id,
      name: category.name,
      usualAmount: category.fixedAmount as number,
      expense: expense ? { id: expense.id, amount: expense.amount, spentOn: isoDay(expense.spentOn) } : null,
    };
  });
}

// Cocher la charge d'une période : crée la dépense, datée d'aujourd'hui si on est dans cette période, sinon du premier jour
// (un mois ou une année passés qu'on rattrape). Elle compte à cette date exacte, comme n'importe quelle dépense. Une période
// à venir se refuse, et une charge mensuelle ne se coche pas pour une année (ni l'inverse). Deux clics : la base (index
// unique) refuse le second.
export async function tickCharge(categoryId: number, period: string, amountOverride: number | undefined, userId: number, now: Date = new Date()) {
  const today = algiersDate(now);
  const kind = periodKind(period);
  const currentPeriod = today.slice(0, kind === "year" ? 4 : 7);
  if (period > currentPeriod) throw new AppError(400, "Une charge ne se coche pas pour une période à venir");
  const category = await assertUsableCategory(categoryId);
  if (category.fixedAmount === null || category.fixedPeriod === null) throw new AppError(400, "Cette catégorie n'est pas une charge fixe");
  if (category.fixedPeriod !== kind) throw new AppError(400, category.fixedPeriod === "year" ? "Cette charge se coche par année" : "Cette charge se coche par mois");
  const firstDay = kind === "year" ? `${period}-01-01` : `${period}-01`;
  const spentOn = period === currentPeriod ? today : firstDay;
  try {
    return await prisma.expense.create({
      data: { categoryId, description: category.name, amount: amountOverride ?? category.fixedAmount, spentOn: asDate(spentOn), chargePeriod: period, createdById: userId },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw new AppError(409, "Cette charge est déjà cochée pour cette période");
    throw error;
  }
}

// Ce que l'historique ajoute à son bilan (même jours inclus) : les charges de fonctionnement qui diminuent le bénéfice, et
// les achats de marchandise (comptés à part).
export async function expensesForPeriod(from: string, to: string) {
  const rows = await prisma.expense.findMany({
    where: { spentOn: { gte: asDate(from), lte: asDate(to) }, voidedAt: null },
    select: { amount: true, categoryId: true, category: { select: { name: true, isGoods: true } } },
  });
  const { operating, stock } = expenseTotals(
    rows.map((row) => ({ amount: row.amount, categoryId: row.categoryId, categoryName: row.category.name, isGoods: row.category.isGoods, voided: false })),
  );
  return { operating, stock };
}

