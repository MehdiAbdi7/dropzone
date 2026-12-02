import { prisma, type Tx } from "../../config/db.js";
import { sendMail, type Mail } from "../../config/mail.js";
import { AppError } from "../../utils/AppError.js";

// Les limites des emails envoyés à la demande d'un visiteur, communes à l'inscription et au mot de passe oublié.

export const RESEND_DELAY_SECONDS = 60;
const SENDS_PER_HOUR = 5;
const SENDS_PER_DAY = 400;
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// Vérifie les limites et réserve un envoi. Le verrou PostgreSQL fait passer les demandes une par une : sans lui,
// trois clics simultanés liraient tous « aucun envoi récent » et enverraient trois emails. Un seul verrou pour tout
// le site, car le plafond du jour est commun ; il ne dure que ces quelques lectures.
async function reserveSend(email: string) {
  return prisma.$transaction(async (tx: Tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('email_sends'))`;
    const now = Date.now();
    const recent = await tx.emailSend.findMany({
      where: { email, sentAt: { gt: new Date(now - HOUR) } },
      orderBy: { sentAt: "desc" },
      select: { sentAt: true },
    });
    const wait = recent[0] ? Math.ceil(RESEND_DELAY_SECONDS - (now - recent[0].sentAt.getTime()) / 1000) : 0;
    if (wait > 0) {
      throw new AppError(429, `Patientez ${wait} secondes avant de redemander un code`);
    }
    if (recent.length >= SENDS_PER_HOUR) {
      throw new AppError(429, "Trop de codes demandés, réessayez dans une heure");
    }
    if ((await tx.emailSend.count({ where: { sentAt: { gt: new Date(now - DAY) } } })) >= SENDS_PER_DAY) {
      console.error("Plafond d'emails du jour atteint");
      throw new AppError(503, "Impossible d'envoyer l'email, réessayez plus tard");
    }
    return tx.emailSend.create({ data: { email }, select: { id: true } });
  });
}

// L'envoi, une fois sa place réservée. S'il échoue, la place est rendue : le client n'attend pas 60 secondes pour
// un email qui n'est jamais parti.
export async function sendLimited(email: string, mail: Mail) {
  const reservation = await reserveSend(email);
  try {
    await sendMail(mail);
  } catch (error) {
    await prisma.emailSend.delete({ where: { id: reservation.id } });
    throw error;
  }
}

export async function forgetOldSends() {
  await prisma.emailSend.deleteMany({ where: { sentAt: { lt: new Date(Date.now() - DAY) } } });
}
