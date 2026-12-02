import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { env } from "../../config/env.js";

export const CODE_TTL_MINUTES = 10;

// Six chiffres tirés par le générateur cryptographique de Node (`Math.random` se devine).
export function generateCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

// Un hash simple ne suffirait pas : il n'y a qu'un million de codes, qui s'essaient tous en un instant sur une base
// volée. Le HMAC mêle au calcul une clé que la base ne contient pas. Elle est dérivée de JWT_SECRET pour ne pas
// demander une variable de plus, et distincte de lui : une empreinte de code ne ressemble en rien à un jeton.
const key = createHmac("sha256", env.JWT_SECRET).update("registration-code").digest();

// L'identifiant de l'inscription entre dans le calcul : le même code n'a jamais deux fois la même empreinte.
export function hashCode(registrationId: string, code: string): string {
  return createHmac("sha256", key).update(`${registrationId}:${code}`).digest("hex");
}

// `timingSafeEqual` compare sans s'arrêter au premier caractère différent : la durée ne dit rien.
export function codeMatches(storedHash: string, registrationId: string, code: string): boolean {
  return timingSafeEqual(Buffer.from(storedHash, "hex"), Buffer.from(hashCode(registrationId, code), "hex"));
}
