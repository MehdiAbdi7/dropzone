// Le code des prix d'achat sans réseau (10/12, demande de Mehdi). En ligne, c'est le serveur qui vérifie le code. Le
// téléphone garde aussi l'« empreinte » qu'il envoie (un calcul à sens unique du code) : hors ligne, il refait le calcul
// avec le code tapé et compare. Le code lui-même n'est jamais gardé. Un code à 4 chiffres se retrouve vite à partir de son
// empreinte : ce code cache les prix au client qui regarde l'écran, pas à quelqu'un qui fouille le téléphone.

export type KeptCostPin = { configured: boolean; fingerprint?: string };

const KEPT_KEY = "dropzone-cost-pin";
const ATTEMPTS_KEY = "dropzone-cost-pin-attempts";

export function readKeptPin(): KeptCostPin | null {
  try {
    return JSON.parse(localStorage.getItem(KEPT_KEY) ?? "null") as KeptCostPin | null;
  } catch {
    return null;
  }
}

export function keepPin(status: KeptCostPin): void {
  try {
    localStorage.setItem(KEPT_KEY, JSON.stringify(status));
  } catch {
    // Mémoire du navigateur refusée : le code ne marchera qu'en ligne.
  }
}

export function forgetKeptPin(): void {
  try {
    localStorage.removeItem(KEPT_KEY);
  } catch {
    // Rien à oublier.
  }
}

const fromHex = (text: string) =>
  /^([0-9a-f]{2})+$/.test(text) ? Uint8Array.from(text.match(/../g)!, (byte) => parseInt(byte, 16)) : null;

// Le code tapé donne-t-il la même empreinte « tours:sel:empreinte » (PBKDF2, comme le serveur) ?
export async function matchesFingerprint(pin: string, fingerprint: string): Promise<boolean> {
  const [rounds, saltHex = "", hashHex = ""] = fingerprint.split(":");
  const salt = fromHex(saltHex);
  const iterations = Number(rounds);
  if (!salt || !fromHex(hashHex) || !(iterations > 0)) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, hashHex.length * 4);
  return Array.from(new Uint8Array(bits), (byte) => byte.toString(16).padStart(2, "0")).join("") === hashHex;
}

// La limite d'essais hors ligne : l'API ne peut pas la tenir, le téléphone le fait.
export const OFFLINE_TRIES = 5;
const BLOCK_MS = 15 * 60_000;
export type Attempts = { wrong: number; blockedUntil: number };
export const NO_ATTEMPTS: Attempts = { wrong: 0, blockedUntil: 0 };

export function afterWrongPin(attempts: Attempts, now: number): Attempts {
  // Un blocage terminé repart de zéro.
  const wrong = (attempts.blockedUntil && now >= attempts.blockedUntil ? 0 : attempts.wrong) + 1;
  return { wrong, blockedUntil: wrong >= OFFLINE_TRIES ? now + BLOCK_MS : 0 };
}

export const blockedMinutes = (attempts: Attempts, now: number) => Math.max(0, Math.ceil((attempts.blockedUntil - now) / 60_000));

// La vérification hors ligne : lève le message à montrer, sous la même forme qu'une erreur de l'API.
export async function checkPinOffline(pin: string, kept: KeptCostPin | null): Promise<void> {
  const refuse = (message: string) => ({ data: { error: { message } } });
  if (!kept?.fingerprint) {
    throw refuse("Pas de réseau, et ce téléphone n'a pas encore reçu le code : ouvrez le back-office une fois avec du réseau");
  }
  let attempts = NO_ATTEMPTS;
  try {
    attempts = (JSON.parse(localStorage.getItem(ATTEMPTS_KEY) ?? "null") as Attempts | null) ?? NO_ATTEMPTS;
  } catch {
    // Illisible : on repart de zéro.
  }
  const minutes = blockedMinutes(attempts, Date.now());
  if (minutes > 0) throw refuse(`Trop d'essais : réessayez dans ${minutes} min`);
  const right = await matchesFingerprint(pin, kept.fingerprint);
  try {
    localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(right ? NO_ATTEMPTS : afterWrongPin(attempts, Date.now())));
  } catch {
    // La limite ne tiendra pas ; la vérification reste juste.
  }
  if (!right) throw refuse("Code incorrect");
}
