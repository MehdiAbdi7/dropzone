import { randomUUID } from "node:crypto";
import { prisma } from "../../config/db.js";
import { AppError } from "../../utils/AppError.js";
import { adminCodeMail } from "./adminLoginMails.js";
import { CODE_TTL_MINUTES, codeMatches, generateCode, hashCode } from "./emailCode.js";
import { RESEND_DELAY_SECONDS, forgetOldSends, sendLimited } from "./emailQuota.js";

// La connexion de l'administrateur en deux temps (12/12) : le mot de passe (auth.service), puis un code envoyé à son
// adresse. Un mot de passe volé ne suffit plus. Cinq essais par code, dix minutes, un seul usage.

const MAX_ATTEMPTS = 5;
const DAY = 24 * 60 * 60 * 1000;
const WRONG_CODE = "Code incorrect ou expiré. Vérifiez-le ou demandez un nouveau code.";
const RESTART = "Demande expirée, reconnectez-vous.";

const expiry = () => new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000);

export async function startAdminLogin(user: { id: number; email: string; tokenVersion: number }) {
  await prisma.adminLoginCode.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - DAY) } } });
  await forgetOldSends();
  const id = randomUUID();
  const code = generateCode();
  await sendLimited(user.email, adminCodeMail(user.email, code));
  await prisma.adminLoginCode.create({
    data: { id, userId: user.id, tokenVersion: user.tokenVersion, codeHash: hashCode(id, code), expiresAt: expiry() },
  });
  return { loginId: id, email: user.email, resendIn: RESEND_DELAY_SECONDS };
}

export async function resendAdminCode(id: string) {
  const request = await prisma.adminLoginCode.findUnique({ where: { id }, select: { user: { select: { email: true } } } });
  if (!request) {
    throw new AppError(400, RESTART);
  }
  const { email } = request.user;
  const code = generateCode();
  await sendLimited(email, adminCodeMail(email, code));
  // Le nouveau code n'est enregistré qu'une fois parti : un envoi en échec laisse l'ancien valable.
  await prisma.adminLoginCode.updateMany({ where: { id }, data: { codeHash: hashCode(id, code), expiresAt: expiry(), attempts: 0 } });
  return { resendIn: RESEND_DELAY_SECONDS };
}

export async function verifyAdminCode(id: string, code: string) {
  const wrong = () => new AppError(400, WRONG_CODE);
  // L'essai est compté avant la comparaison, en une seule requête qui contrôle aussi la limite.
  const counted = await prisma.adminLoginCode.updateMany({
    where: { id, attempts: { lt: MAX_ATTEMPTS }, expiresAt: { gt: new Date() } },
    data: { attempts: { increment: 1 } },
  });
  if (counted.count === 0) {
    throw wrong();
  }
  const request = await prisma.adminLoginCode.findUnique({ where: { id } });
  if (!request || !codeMatches(request.codeHash, id, code)) {
    throw wrong();
  }
  // Usage unique : la demande est supprimée avant de connecter.
  const used = await prisma.adminLoginCode.deleteMany({ where: { id, codeHash: request.codeHash } });
  // Le compte est relu : désactivé, plus administrateur ou mot de passe changé depuis la demande, il n'entre pas.
  const user = await prisma.user.findFirst({
    where: { id: request.userId, role: "admin", disabled: false, tokenVersion: request.tokenVersion },
    omit: { tokenVersion: false },
  });
  if (!used.count || !user) {
    throw wrong();
  }
  return user;
}
