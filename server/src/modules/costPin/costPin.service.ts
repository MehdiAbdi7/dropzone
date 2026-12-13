import { pbkdf2Sync, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import jwt from "jsonwebtoken";
import { prisma } from "../../config/db.js";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/AppError.js";

// Le code à 4 chiffres des prix d'achat (27/11, demande de Mehdi). Le back-office cache par défaut tout ce qui révèle un
// prix d'achat (le prix lui-même, la marge, le bénéfice) : un client qui regarde l'écran du vendeur ne le voit pas. L'admin
// choisit le code à la main (Réglages) et le donne à ses employés ; taper le code montre les prix, un bouton les recache.
// Sans code réglé, la protection est coupée : rien n'est caché (le comportement d'avant).

// Le code est gardé chiffré (scrypt avec un sel au hasard), jamais en clair : lire la base ne donne pas le code d'un coup.
// Quatre chiffres ne font que 10 000 possibilités : un code volé avec la base se retrouve vite. Le vrai garde-fou est la
// limite d'essais de la route de vérification (rateLimiters.ts).
const KEY_LENGTH = 32;

export function hashPin(pin: string): string {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${scryptSync(pin, salt, KEY_LENGTH).toString("hex")}`;
}

export function pinMatches(pin: string, stored: string): boolean {
  const [saltHex, hashHex] = stored.split(":");
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = scryptSync(pin, Buffer.from(saltHex, "hex"), expected.length);
  // `timingSafeEqual` : la comparaison dure autant de temps que le code soit juste ou faux.
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

// L'empreinte gardée par le téléphone (10/12), « tours:sel:empreinte » : PBKDF2, que le navigateur sait recalculer (pas
// scrypt). Elle permet de vérifier le code sans réseau. Quatre chiffres se retrouvent vite à partir d'elle : elle n'est
// donnée qu'au comptoir et à l'admin, qui connaissent le code et reçoivent déjà les prix d'achat.
const OFFLINE_ROUNDS = 100_000;

export function offlineFingerprint(pin: string): string {
  const salt = randomBytes(16);
  const hash = pbkdf2Sync(pin, salt, OFFLINE_ROUNDS, KEY_LENGTH, "sha256");
  return `${OFFLINE_ROUNDS}:${salt.toString("hex")}:${hash.toString("hex")}`;
}

export async function getOfflineFingerprint(): Promise<string | null> {
  const settings = await prisma.storeSettings.findUniqueOrThrow({ where: { id: 1 }, select: { costPinOfflineHash: true } });
  return settings.costPinOfflineHash;
}

async function storedHash(): Promise<string | null> {
  const settings = await prisma.storeSettings.findUniqueOrThrow({ where: { id: 1 }, select: { costPinHash: true } });
  return settings.costPinHash;
}

// Un code est-il réglé ? (Le back-office n'en cache les prix que si oui.)
export async function isCostPinSet(): Promise<boolean> {
  return (await storedHash()) !== null;
}

export async function setCostPin(pin: string): Promise<void> {
  await prisma.storeSettings.update({ where: { id: 1 }, data: { costPinHash: hashPin(pin), costPinOfflineHash: offlineFingerprint(pin) } });
}

export async function clearCostPin(): Promise<void> {
  await prisma.storeSettings.update({ where: { id: 1 }, data: { costPinHash: null, costPinOfflineHash: null } });
}

// Le code tapé est-il le bon ? Sans code réglé, il n'y a rien à déverrouiller : refusé clairement plutôt que « bon » par erreur.
export async function checkCostPin(pin: string): Promise<void> {
  const stored = await storedHash();
  if (stored === null) {
    throw new AppError(409, "Aucun code n'est réglé");
  }
  if (!pinMatches(pin, stored)) {
    throw new AppError(401, "Code incorrect");
  }
  // Un code réglé avant le hors ligne n'a pas encore son empreinte : le premier code juste la crée. Conditionnelle sur le
  // code vérifié : s'il vient d'être changé, on n'écrit rien.
  await prisma.storeSettings.updateMany({
    where: { id: 1, costPinHash: stored, costPinOfflineHash: null },
    data: { costPinOfflineHash: offlineFingerprint(pin) },
  });
}

// Le laissez-passer (13/12) : un code juste rend un jeton court, que le navigateur renvoie pour recevoir les prix d'achat.
// Il est lié au compte et au code en cours (un morceau de son empreinte) : changer le code les annule tous. Une autre clé
// que celle des sessions, pour qu'il ne puisse jamais servir de cookie de connexion.
const unlockSecret = () => `${env.JWT_SECRET}:cost-unlock`;
const codeMark = (stored: string) => stored.slice(-16);

export async function signUnlock(userId: number): Promise<string> {
  const stored = await storedHash();
  return jwt.sign({ code: codeMark(stored!) }, unlockSecret(), { subject: String(userId), expiresIn: "10m" });
}

export async function isUnlockValid(token: string, userId: number): Promise<boolean> {
  try {
    const payload = jwt.verify(token, unlockSecret()) as { sub: string; code: string };
    const stored = await storedHash();
    return stored !== null && payload.sub === String(userId) && payload.code === codeMark(stored);
  } catch {
    return false;
  }
}
