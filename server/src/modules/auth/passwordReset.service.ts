import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "../../config/db.js";
import { sendMail } from "../../config/mail.js";
import { AppError } from "../../utils/AppError.js";
import { SALT_ROUNDS } from "./auth.service.js";
import { CODE_TTL_MINUTES, codeMatches, generateCode, hashCode } from "./emailCode.js";
import { RESEND_DELAY_SECONDS, forgetOldSends, sendLimited } from "./emailQuota.js";
import { passwordChangedMail, resetCodeMail } from "./passwordResetMails.js";

// Mot de passe oublié (02/12). Contrairement à l'inscription, on dit tout de suite à l'écran qu'une adresse n'a pas
// de compte (décision du magasin) : le client qui s'est trompé le voit, et aucun email ne part vers une adresse
// inventée. Le prix : on peut savoir si une adresse a un compte ; la limite par IP (rateLimiters.ts) freine les essais.

const MAX_ATTEMPTS = 5;
const DAY = 24 * 60 * 60 * 1000;
const WRONG_CODE = "Code incorrect ou expiré. Vérifiez-le ou demandez un nouveau code.";

// Les clients seulement. Le personnel est exclu : les adresses de ses comptes sont choisies par l'admin, parfois
// inventées, et leur vrai propriétaire pourrait prendre le compte. Les comptes désactivés aussi. La même condition
// est revérifiée au moment de changer.
const ALLOWED = { disabled: false, role: "customer" } as const;

const expiry = () => new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000);

// Une seule réponse pour une adresse inconnue, un compte du personnel et un compte désactivé : la distinguer
// désignerait les comptes du back-office à qui essaie des adresses.
async function requireResettable(email: string) {
  const found = await prisma.user.count({ where: { email, ...ALLOWED } });
  if (found === 0) {
    throw new AppError(404, "Aucun compte client n'est lié à cet email sur notre site.");
  }
}

export async function startPasswordReset(email: string) {
  await prisma.passwordReset.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - DAY) } } });
  await forgetOldSends();
  await requireResettable(email);
  const id = randomUUID();
  const code = generateCode();
  await sendLimited(email, resetCodeMail(email, code));
  await prisma.passwordReset.create({ data: { id, email, codeHash: hashCode(id, code), expiresAt: expiry() } });
  return { resetId: id, resendIn: RESEND_DELAY_SECONDS };
}

export async function resendResetCode(id: string) {
  const request = await prisma.passwordReset.findUnique({ where: { id }, select: { email: true } });
  if (!request) {
    throw new AppError(400, "Demande expirée, recommencez.");
  }
  await requireResettable(request.email);
  const code = generateCode();
  await sendLimited(request.email, resetCodeMail(request.email, code));
  // Le nouveau code n'est enregistré qu'une fois parti : un envoi en échec laisse l'ancien valable.
  await prisma.passwordReset.updateMany({ where: { id }, data: { codeHash: hashCode(id, code), expiresAt: expiry(), attempts: 0 } });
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
