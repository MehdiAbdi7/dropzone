import { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../config/db.js";
import { AppError } from "../../utils/AppError.js";
import { algiersDate } from "../../utils/algiersTime.js";
import { isDueDate, monthsOf, nextDue, shareInRange } from "./chargeSchedule.js";
import { expenseTotals } from "./expenseTotals.js";
import type { CreateCategory, CreateExpense, PayCharge, UpdateCategory, UpdateExpense } from "./expenses.schema.js";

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
  return categories.map(({ _count, fixedStart, ...category }) => ({ ...category, fixedStart: fixedStart && isoDay(fixedStart), expenseCount: _count.expenses }));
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
    prisma.expenseCategory.create({ data: { ...input, fixedStart: input.fixedStart && asDate(input.fixedStart) } }),
  );
};

export async function updateCategory(id: number, input: UpdateCategory) {
  const { archived, fixedStart, ...fields } = input;
  const current = await prisma.expenseCategory.findUnique({ where: { id } });
  if (!current) throw new AppError(404, "Catégorie introuvable");
  const fixedAmount = fields.fixedAmount === undefined ? current.fixedAmount : fields.fixedAmount;
  assertNotGoodsAndFixed(fields.isGoods ?? current.isGoods, fixedAmount);
  // Montant, rythme et première échéance vont ensemble, aussi après un changement partiel.
  const after = [fixedAmount, fields.fixedPeriod === undefined ? current.fixedPeriod : fields.fixedPeriod, fields.fixedEvery === undefined ? current.fixedEvery : fields.fixedEvery, fixedStart === undefined ? current.fixedStart : fixedStart];
  if (new Set(after.map((field) => field === null)).size > 1) throw new AppError(400, "Une charge fixe a son montant, son rythme et sa première échéance");
  return saveCategory(() =>
    prisma.expenseCategory.update({
      where: { id },
      data: { ...fields, ...(fixedStart === undefined ? {} : { fixedStart: fixedStart && asDate(fixedStart) }), ...(archived === undefined ? {} : { archivedAt: archived ? new Date() : null }) },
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
  const { counted, shares } = await chargesCounted(from, to);
  return {
    from,
    to,
    // `counted` : les charges qui pèsent sur le résultat de la période (les fixes réparties), `shares` : la part de chacune.
    counted,
    shares,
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

// ---------- Les charges fixes ----------

// Toutes les charges fixes non archivées, chacune avec sa prochaine échéance (la première pas encore payée) et son dernier
// paiement, qu'on peut annuler.
export async function listCharges(now: Date = new Date()) {
  const categories = await prisma.expenseCategory.findMany({
    where: { fixedPeriod: { not: null }, archivedAt: null },
    orderBy: { name: "asc" },
    include: { expenses: { where: { chargePeriod: { not: null }, voidedAt: null }, orderBy: { chargePeriod: "desc" } } },
  });
  const today = algiersDate(now);
  return categories.map((category) => {
    const every = category.fixedEvery as number;
    const unit = category.fixedPeriod as "month" | "year";
    const due = nextDue(isoDay(category.fixedStart as Date), monthsOf(every, unit), new Set(category.expenses.map((e) => e.chargePeriod as string)));
    const last = category.expenses[0];
    return {
      categoryId: category.id,
      name: category.name,
      usualAmount: category.fixedAmount as number,
      every,
      unit,
      nextDue: due,
      overdue: due <= today,
      lastPayment: last ? { id: last.id, amount: last.amount, paidOn: isoDay(last.spentOn), dueOn: last.chargePeriod as string } : null,
    };
  });
}

// Payer une échéance : crée la dépense au jour du paiement, et garde sur elle le nombre de mois qu'elle couvre. Une
// échéance future se paie d'avance ; le paiement, lui, n'est jamais daté du futur. Deux clics : l'index unique refuse le second.
export async function payCharge(input: PayCharge, userId: number, now: Date = new Date()) {
  assertNotFuture(input.paidOn, now);
  const category = await assertUsableCategory(input.categoryId);
  const { fixedAmount, fixedEvery, fixedPeriod, fixedStart } = category;
  if (fixedAmount === null || fixedEvery === null || fixedPeriod === null || fixedStart === null) throw new AppError(400, "Cette catégorie n'est pas une charge fixe");
  const months = monthsOf(fixedEvery, fixedPeriod);
  if (!isDueDate(isoDay(fixedStart), months, input.dueOn)) throw new AppError(400, "Ce jour n'est pas une échéance de cette charge");
  try {
    return await prisma.expense.create({
      data: { categoryId: category.id, description: category.name, amount: input.amount ?? fixedAmount, spentOn: asDate(input.paidOn), chargePeriod: input.dueOn, coveredMonths: months, createdById: userId },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw new AppError(409, "Cette échéance est déjà payée");
    throw error;
  }
}

// Les charges qui pèsent sur le résultat d'une période : une dépense ordinaire compte à sa date, le paiement d'une charge
// fixe pour la part des mois qu'il couvre (un loyer d'un an = 1/12 par mois), même payé avant ou après la période.
async function chargesCounted(from: string, to: string) {
  const [ordinary, fixed] = await Promise.all([
    prisma.expense.aggregate({ _sum: { amount: true }, where: { coveredMonths: null, voidedAt: null, category: { isGoods: false }, spentOn: { gte: asDate(from), lte: asDate(to) } } }),
    prisma.expense.findMany({ where: { coveredMonths: { not: null }, voidedAt: null, category: { isGoods: false } }, include: { category: true } }),
  ]);
  const byName = new Map<string, number>();
  for (const expense of fixed) {
    const share = shareInRange(expense.amount, expense.chargePeriod as string, expense.coveredMonths as number, from, to);
    if (share > 0) byName.set(expense.category.name, (byName.get(expense.category.name) ?? 0) + share);
  }
  const shares = [...byName].map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount);
  return { counted: (ordinary._sum.amount ?? 0) + shares.reduce((sum, share) => sum + share.amount, 0), shares };
}

// Ce que l'historique ajoute à son bilan (même jours inclus) : les charges qui diminuent le bénéfice (les fixes réparties),
// et les achats de marchandise (comptés à part, à leur date).
export async function expensesForPeriod(from: string, to: string) {
  const [{ counted }, stock] = await Promise.all([
    chargesCounted(from, to),
    prisma.expense.aggregate({ _sum: { amount: true }, where: { voidedAt: null, category: { isGoods: true }, spentOn: { gte: asDate(from), lte: asDate(to) } } }),
  ]);
  return { operating: counted, stock: stock._sum.amount ?? 0 };
}
