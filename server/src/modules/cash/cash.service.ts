import { prisma, type Tx } from "../../config/db.js";
import { AppError } from "../../utils/AppError.js";
import { algiersDate } from "../../utils/algiersTime.js";
import { autoCloseCashDays, autoCloseTime } from "./autoClose.js";
import { cashSummary } from "./cashSummary.js";

const asDate = (day: string) => new Date(`${day}T00:00:00Z`);

// La journée de caisse d'aujourd'hui (heure d'Alger), avec ses mouvements et son résumé.
export async function getTodayCash(now: Date = new Date()) {
  await autoCloseCashDays(now);
  const date = algiersDate(now);
  const [day, allMovements, reopenings] = await Promise.all([
    prisma.cashDay.findUnique({ where: { date: asDate(date) } }),
    prisma.moneyMovement.findMany({ where: { businessDate: asDate(date) }, orderBy: { createdAt: "asc" } }),
    prisma.cashReopening.findMany({ where: { businessDate: asDate(date) }, orderBy: { id: "asc" } }),
  ]);
  // La caisse, c'est le tiroir du magasin : l'argent d'une livraison (17/11, lot 4) n'y entre jamais.
  // Il est montré à part, pour que le vendeur sache qu'il est arrivé aujourd'hui.
  const movements = allMovements.filter((movement) => movement.orderType !== "delivery");
  const deliveriesCollected = allMovements
    .filter((movement) => movement.orderType === "delivery")
    .reduce((sum, movement) => sum + movement.amount, 0);
  const toCount = await daysToCount(date);
  return { date, day, summary: day ? cashSummary(day, movements) : null, movements, deliveriesCollected, reopenings, toCount };
}

// Les caisses des jours passés fermées toutes seules et pas encore comptées (09/12), avec ce qu'elles devraient contenir.
async function daysToCount(today: string) {
  const days = await prisma.cashDay.findMany({
    where: { date: { lt: asDate(today) }, closedAt: { not: null }, countedCash: null },
    orderBy: { date: "asc" },
  });
  if (days.length === 0) return [];
  const movements = await prisma.moneyMovement.findMany({
    where: { businessDate: { in: days.map((day) => day.date) } },
  });
  return days.map((day) => {
    const own = movements.filter(
      (movement) => movement.orderType !== "delivery" && movement.businessDate.getTime() === day.date.getTime(),
    );
    return { date: day.date.toISOString().slice(0, 10), expectedCash: cashSummary(day, own).expectedCash };
  });
}

// Rouvrir la caisse d'AUJOURD'HUI, fermée par erreur ou pour une vente tardive. L'argent déjà
// encaissé reste dans le jour (les dates restent vraies) ; seul le comptage est effacé, et la
// trace garde l'ancien. Conditionnelle comme la fermeture : seul celui qui fait passer la ligne
// de « fermée » à « ouverte » écrit la trace. Une caisse d'un jour passé ne se rouvre pas : une
// correction s'écrit le jour où elle est faite.
export async function reopenCashDay(userId: number, now: Date = new Date()) {
  await autoCloseCashDays(now);
  const date = asDate(algiersDate(now));
  await prisma.$transaction(async (tx) => {
    // `FOR UPDATE` : la ligne est verrouillée avant d'être lue. Une fermeture ou une autre
    // réouverture simultanée attend la fin de cette transaction, donc le comptage qu'on trace
    // est bien celui qu'on efface (sinon la trace pourrait garder un ancien montant).
    const [day] = await tx.$queryRaw<{ counted_cash: number | null; closed_at: Date | null }[]>`
      SELECT counted_cash, closed_at FROM cash_days WHERE date = ${algiersDate(now)}::date FOR UPDATE`;
    if (!day) {
      throw new AppError(409, "Ouvrez la journée de caisse d'abord");
    }
    if (!day.closed_at) {
      throw new AppError(409, "La journée de caisse est déjà ouverte");
    }
    await tx.cashDay.update({ where: { date }, data: { countedCash: null, closedAt: null, closedById: null } });
    await tx.cashReopening.create({
      data: { businessDate: date, userId, previousCountedCash: day.counted_cash, previousClosedAt: day.closed_at },
    });
  });
  return getTodayCash(now);
}

// `replayed` : ouverture faite hors ligne. Si la caisse a été ouverte entre-temps par quelqu'un d'autre, c'est fait.
export async function openCashDay(openingFloat: number, userId: number, now: Date = new Date(), replayed = false) {
  const date = asDate(algiersDate(now));
  // L'index unique sur la date refuse une deuxième ouverture, même simultanée.
  const existing = await prisma.cashDay.findUnique({ where: { date } });
  if (existing && replayed) {
    return getTodayCash(now);
  }
  if (existing) {
    throw new AppError(409, "La journée de caisse est déjà ouverte");
  }
  try {
    await prisma.cashDay.create({ data: { date, openingFloat, openedById: userId, openedAt: now } });
  } catch {
    throw new AppError(409, "La journée de caisse est déjà ouverte");
  }
  return getTodayCash(now);
}

// Fermer en comptant, ou compter après coup une caisse fermée toute seule (`businessDate` pour un jour passé).
export async function closeCashDay(countedCash: number, userId: number, now: Date = new Date(), businessDate?: string) {
  await autoCloseCashDays(now);
  const date = asDate(businessDate ?? algiersDate(now));
  const day = await prisma.cashDay.findUnique({ where: { date } });
  if (!day) {
    throw new AppError(409, "Ouvrez la journée de caisse d'abord");
  }
  // Conditionnelle : un comptage fait ne change jamais après coup.
  const { count } = await prisma.cashDay.updateMany({
    where: { date, countedCash: null, closedAt: day.closedAt },
    data: { countedCash, closedAt: day.closedAt ?? now, closedById: userId },
  });
  if (count !== 1) {
    throw new AppError(409, "La journée de caisse est déjà fermée");
  }
  return getTodayCash(now);
}

// Pour les ventes, retraits et échanges : la caisse du jour doit être ouverte et pas fermée.
// `FOR SHARE` : la ligne de la caisse est verrouillée en lecture jusqu'à la fin de la transaction.
// Une fermeture de caisse (un UPDATE de cette ligne) qui arrive entre ce contrôle et l'écriture de
// l'argent attend le commit : l'argent n'est jamais daté d'une caisse déjà fermée, dont le
// comptage et l'écart ne doivent plus bouger.
export async function requireOpenCashDay(tx: Tx, now: Date) {
  const [day] = await tx.$queryRaw<
    { id: number; date: Date; opened_at: Date; closed_at: Date | null; counted_cash: number | null }[]
  >`SELECT id, date, opened_at, closed_at, counted_cash FROM cash_days WHERE date = ${algiersDate(now)}::date FOR SHARE`;
  if (!day) {
    throw new AppError(409, "Ouvrez la journée de caisse d'abord");
  }
  // `now` est l'heure de la vente : une vente faite hors ligne avant la fermeture automatique passe encore, tant que le
  // tiroir n'a pas été compté. Une caisse pas encore fermée en base l'est déjà si son heure est passée.
  const closedAt = day.closed_at ?? (await autoCloseTime(tx, { date: day.date, openedAt: day.opened_at }));
  if (now >= closedAt || (day.closed_at && day.counted_cash !== null)) {
    throw new AppError(409, "La journée de caisse est fermée : rouvrez-la dans Caisse, puis recommencez");
  }
  return day;
}
