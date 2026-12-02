import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "../../config/db.js";
import { sendMail } from "../../config/mail.js";
import { AppError } from "../../utils/AppError.js";
import { SALT_ROUNDS } from "./auth.service.js";
import { CODE_TTL_MINUTES, codeMatches, generateCode, hashCode } from "./emailCode.js";
import { RESEND_DELAY_SECONDS, forgetOldSends, sendLimited } from "./emailQuota.js";
import { noAccountMail, passwordChangedMail, resetCodeMail, resetRefusedMail } from "./passwordResetMails.js";

// Mot de passe oublié (02/12). Comme à l'inscription : qu'un email ait un compte ou non, qu'il ait le droit ou
// non, les réponses et les limites sont les mêmes, et un email part toujours. Seul son contenu change.

const MAX_ATTEMPTS = 5;
const DAY = 24 * 60 * 60 * 1000;
const WRONG_CODE = "Code incorrect ou expiré. Vérifiez-le ou demandez un nouveau code.";

// Ni les administrateurs (sans double authentification, voler leur boîte mail donnerait toute la boutique), ni les
// comptes désactivés. Écrit une fois : sert à choisir l'email, puis à revérifier au moment de changer.
const ALLOWED = { disabled: false, role: { not: "admin" } } as const;

const expiry = () => new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000);

// Envoie ce qui convient à cette adresse et dit si un code est parti.
async function sendFor(email: string, code: string) {
  const user = await prisma.user.findUnique({ where: { email }, select: { role: true, disabled: true } });
  const allowed = user !== null && !user.disabled && user.role !== "admin";
  await sendLimited(email, allowed ? resetCodeMail(email, code) : user ? resetRefusedMail(email) : noAccountMail(email));
  return allowed;
}

export async function startPasswordReset(email: string) {
  await prisma.passwordReset.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - DAY) } } });
  await forgetOldSends();
  const id = randomUUID();
  const code = generateCode();
  const allowed = await sendFor(email, code);
  await prisma.passwordReset.create({ data: { id, email, codeHash: allowed ? hashCode(id, code) : null, expiresAt: expiry() } });
  return { resetId: id, resendIn: RESEND_DELAY_SECONDS };
}

export async function resendResetCode(id: string) {
  const request = await prisma.passwordReset.findUnique({ where: { id }, select: { email: true } });
  if (!request) {
    throw new AppError(400, "Demande expirée, recommencez.");
  }
  const code = generateCode();
  const allowed = await sendFor(request.email, code);
  // Le nouveau code n'est enregistré qu'une fois parti : un envoi en échec laisse l'ancien valable.
  await prisma.passwordReset.updateMany({
    where: { id },
    data: { codeHash: allowed ? hashCode(id, code) : null, expiresAt: expiry(), attempts: 0 },
  });
  return { resendIn: RESEND_DELAY_SECONDS };
}

export async function resetPassword(id: string, code: string, newPassword: string) {
  const wrong = () => new AppError(400, WRONG_CODE);
  // L'essai est compté avant la comparaison, en une seule requête qui contrôle aussi la limite.
  const counted = await prisma.passwordReset.updateMany({
    where: { id, attempts: { lt: MAX_ATTEMPTS }, expiresAt: { gt: new Date() } },
    data: { attempts: { increment: 1 } },
  });
  if (counted.count === 0) {
    throw wrong();
  }
  const request = await prisma.passwordReset.findUnique({ where: { id } });
  if (!request?.codeHash || !codeMatches(request.codeHash, id, code)) {
    throw wrong();
  }
  const { email, codeHash } = request;
  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  const user = await prisma.$transaction(async (tx) => {
    // Usage unique : la demande est supprimée d'abord.
    const used = await tx.passwordReset.deleteMany({ where: { id, codeHash } });
    // `tokenVersion` monte : toutes les sessions déjà ouvertes sont refusées à la requête suivante.
    const changed = used.count
      ? await tx.user.updateMany({ where: { email, ...ALLOWED }, data: { passwordHash, tokenVersion: { increment: 1 } } })
      : { count: 0 };
    if (changed.count === 0) {
      throw wrong();
    }
    await tx.passwordReset.deleteMany({ where: { email } });
    return tx.user.findUniqueOrThrow({ where: { email }, omit: { tokenVersion: false } });
  });
  // La confirmation prévient le propriétaire. Si elle ne part pas, le changement est déjà fait : on ne répond pas
  // « échec » à quelqu'un dont le mot de passe vient de changer (le détail est dans les journaux, config/mail.ts).
  try {
    await sendMail(passwordChangedMail(email));
  } catch {
    // Rien de plus à faire.
  }
  return user;
}
