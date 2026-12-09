import { prisma, type Tx } from "../../config/db.js";
import { addDays, algiersClosingTime, algiersDate } from "../../utils/algiersTime.js";

// La caisse oubliée se ferme toute seule (09/12), sans montant compté : on compte après. Elle se ferme 30 minutes après
// la fin des horaires du jour (ceux saisis pour ce jour, sinon les horaires habituels). Une caisse ouverte après cette
// heure, ou rouverte, reste ouverte jusqu'à minuit. Pas de tâche planifiée : l'heure est calculée quand on lit la caisse
// ou qu'on encaisse, et la fermeture est datée de ce moment-là, pas de celui de la lecture.
const GRACE_MS = 30 * 60 * 1000;

export async function autoCloseTime(db: Tx, day: { date: Date; openedAt: Date }): Promise<Date> {
  const date = day.date.toISOString().slice(0, 10);
  const midnight = algiersClosingTime(addDays(date, 1), "00:00");
  if ((await db.cashReopening.count({ where: { businessDate: day.date } })) > 0) return midnight;
  const special = await db.storeDayHours.findUnique({ where: { date: day.date } });
  const { closingTime } = special ?? (await db.storeSettings.findUniqueOrThrow({ where: { id: 1 }, select: { closingTime: true } }));
  const end = new Date(algiersClosingTime(date, closingTime).getTime() + GRACE_MS);
  return day.openedAt < end ? end : midnight;
}

export async function autoCloseCashDays(now: Date) {
  const open = await prisma.cashDay.findMany({
    where: { closedAt: null, date: { lte: new Date(`${algiersDate(now)}T00:00:00Z`) } },
  });
  for (const day of open) {
    const end = await autoCloseTime(prisma, day);
    // Conditionnelle : une fermeture faite à la main entre-temps garde son heure et son montant.
    if (now >= end) await prisma.cashDay.updateMany({ where: { id: day.id, closedAt: null }, data: { closedAt: end } });
  }
}

// La fin de la journée vient d'être repoussée (horaires changés) : la caisse d'aujourd'hui fermée toute seule, pas
// encore comptée, se rouvre. Une fermeture à la main a toujours un montant compté : elle n'est pas touchée.
export async function resumeCashDay(now: Date = new Date()) {
  const day = await prisma.cashDay.findFirst({
    where: { date: new Date(`${algiersDate(now)}T00:00:00Z`), closedAt: { not: null }, countedCash: null },
  });
  if (day && now < (await autoCloseTime(prisma, day))) {
    await prisma.cashDay.updateMany({ where: { id: day.id, countedCash: null }, data: { closedAt: null } });
  }
}
