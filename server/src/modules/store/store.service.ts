import { prisma, type Tx } from "../../config/db.js";
import { algiersDate, type DayHours, type Hours, type StoreHours } from "../../utils/algiersTime.js";

// Les réglages du magasin : une seule ligne (id = 1), créée par la migration.
// Avec les horaires propres à un jour, d'aujourd'hui et des jours suivants (09/12).
export async function getStoreHours(db: Tx = prisma, now: Date = new Date()): Promise<Required<StoreHours>> {
  const settings = await db.storeSettings.findUniqueOrThrow({
    where: { id: 1 },
    select: { openingTime: true, closingTime: true, closedDays: true, weekHours: true },
  });
  const days = await db.storeDayHours.findMany({
    where: { date: { gte: new Date(`${algiersDate(now)}T00:00:00Z`) } },
    orderBy: { date: "asc" },
  });
  const { weekHours, ...usual } = settings;
  return { ...usual, week: weekHours as Record<string, Hours>, days: days.map((day) => ({ ...day, date: day.date.toISOString().slice(0, 10) })) };
}

export async function setStoreHours(hours: StoreHours): Promise<StoreHours> {
  const { openingTime, closingTime, closedDays, week = {} } = hours;
  await prisma.storeSettings.update({
    where: { id: 1 },
    data: { openingTime, closingTime, closedDays: [...closedDays].sort((a, b) => a - b), weekHours: week },
  });
  return getStoreHours();
}

export async function setDayHours({ date, openingTime, closingTime }: DayHours) {
  const day = new Date(`${date}T00:00:00Z`);
  await prisma.storeDayHours.upsert({
    where: { date: day },
    create: { date: day, openingTime, closingTime },
    update: { openingTime, closingTime },
  });
  return getStoreHours();
}

export async function removeDayHours(date: string) {
  await prisma.storeDayHours.deleteMany({ where: { date: new Date(`${date}T00:00:00Z`) } });
  return getStoreHours();
}

// La réservation illimitée (18/11). Côté admin : l'avance et le numéro. Côté public : seulement le montant de
// l'avance, et seulement si l'offre est complète (avance > 0 et numéro renseigné) ; le numéro ne sort jamais ici.
export async function getReservationSettings(db: Tx = prisma): Promise<{ advance: number; baridiNumber: string; ccpNumber: string }> {
  const settings = await db.storeSettings.findUniqueOrThrow({
    where: { id: 1 },
    select: { reservationAdvance: true, baridiNumber: true, ccpNumber: true },
  });
  return { advance: settings.reservationAdvance, baridiNumber: settings.baridiNumber, ccpNumber: settings.ccpNumber };
}

export async function setReservationSettings(input: { advance: number; baridiNumber: string; ccpNumber: string }) {
  await prisma.storeSettings.update({
    where: { id: 1 },
    data: { reservationAdvance: input.advance, baridiNumber: input.baridiNumber, ccpNumber: input.ccpNumber },
  });
  return getReservationSettings();
}

// La pause des commandes en ligne (09/12) : vrai quand le site n'accepte plus de commande.
export async function getOnlineOrdersPaused(db: Tx = prisma): Promise<boolean> {
  const settings = await db.storeSettings.findUniqueOrThrow({ where: { id: 1 }, select: { onlineOrdersPaused: true } });
  return settings.onlineOrdersPaused;
}

export async function setOnlineOrdersPaused(paused: boolean): Promise<boolean> {
  const settings = await prisma.storeSettings.update({
    where: { id: 1 },
    data: { onlineOrdersPaused: paused },
    select: { onlineOrdersPaused: true },
  });
  return settings.onlineOrdersPaused;
}

// L'avance proposée aux clients, ou null quand l'offre est coupée ou incomplète.
export async function getUnlimitedAdvance(db: Tx = prisma): Promise<number | null> {
  const { advance, baridiNumber, ccpNumber } = await getReservationSettings(db);
  return advance > 0 && (baridiNumber.trim() !== "" || ccpNumber.trim() !== "") ? advance : null;
}
