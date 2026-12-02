import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "../../config/db.js";
import { Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import { SALT_ROUNDS } from "./auth.service.js";
import type { RegisterInput } from "./auth.schema.js";
import { CODE_TTL_MINUTES, codeMatches, generateCode, hashCode } from "./emailCode.js";
import { RESEND_DELAY_SECONDS, forgetOldSends, sendLimited } from "./emailQuota.js";
import { codeMail, existingAccountMail } from "./registrationMails.js";

// L'inscription en deux temps (02/12) : le formulaire crée une demande et envoie un code ; le compte n'existe
// qu'après la saisie de ce code. Une règle traverse tout le fichier : qu'un email ait déjà un compte ou non, les
// réponses, les limites et le travail fait sont les mêmes. Seul le contenu de l'email change.

const MAX_ATTEMPTS = 5;
const DAY = 24 * 60 * 60 * 1000;

const WRONG_CODE = "Code incorrect ou expiré. Vérifiez-le ou demandez un nouveau code.";

const expiry = () => new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000);
const hasAccount = async (email: string) => (await prisma.user.count({ where: { email } })) > 0;

async function send(email: string, existing: boolean, code: string) {
  await sendLimited(email, existing ? existingAccountMail(email) : codeMail(email, code));
}

// Rien à planifier : chaque nouvelle demande efface ce qui a plus de 24 heures.
async function forgetOld() {
  await prisma.pendingRegistration.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - DAY) } } });
  await forgetOldSends();
}

export async function startRegistration({ password, ...data }: RegisterInput) {
  await forgetOld();
  // Haché dans les deux cas : un email déjà pris ne répond pas plus vite.
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const existing = await hasAccount(data.email);
  const id = randomUUID();
  const code = generateCode();
  await send(data.email, existing, code);
  await prisma.pendingRegistration.create({
    data: { id, ...data, passwordHash, codeHash: existing ? null : hashCode(id, code), expiresAt: expiry() },
  });
  return { registrationId: id, resendIn: RESEND_DELAY_SECONDS };
}

export async function resendRegistrationCode(id: string) {
  const pending = await prisma.pendingRegistration.findUnique({ where: { id }, select: { email: true } });
  if (!pending) {
    throw new AppError(400, "Inscription expirée, recommencez.");
  }
  const existing = await hasAccount(pending.email);
  const code = generateCode();
  await send(pending.email, existing, code);
  // Le nouveau code n'est enregistré qu'une fois parti : un envoi en échec laisse l'ancien valable.
  await prisma.pendingRegistration.updateMany({
    where: { id },
    data: { codeHash: existing ? null : hashCode(id, code), expiresAt: expiry(), attempts: 0 },
  });
  return { resendIn: RESEND_DELAY_SECONDS };
}

export async function verifyRegistration(id: string, code: string) {
  const wrong = () => new AppError(400, WRONG_CODE);
  // L'essai est compté AVANT la comparaison, en une seule requête qui contrôle aussi la limite : des essais lancés
  // en même temps ne peuvent pas tous passer.
  const counted = await prisma.pendingRegistration.updateMany({
    where: { id, attempts: { lt: MAX_ATTEMPTS }, expiresAt: { gt: new Date() } },
    data: { attempts: { increment: 1 } },
  });
  if (counted.count === 0) {
    throw wrong();
  }
  const pending = await prisma.pendingRegistration.findUnique({ where: { id } });
  if (!pending?.codeHash || !codeMatches(pending.codeHash, id, code)) {
    throw wrong();
  }
  const { firstName, lastName, email, phone, passwordHash, codeHash } = pending;
  try {
    return await prisma.$transaction(async (tx) => {
      // Usage unique : la demande est supprimée d'abord. Si une autre requête l'a déjà fait, il n'y a rien à créer.
      const used = await tx.pendingRegistration.deleteMany({ where: { id, codeHash } });
      if (used.count === 0) {
        throw wrong();
      }
      const user = await tx.user.create({
        data: { firstName, lastName, email, phone, passwordHash },
        omit: { tokenVersion: false },
      });
      await tx.pendingRegistration.deleteMany({ where: { email } });
      return user;
    });
  } catch (error) {
    // Un compte créé entre-temps avec cet email (page Comptes) : la même réponse qu'un code faux.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw wrong();
    }
    throw error;
  }
}
