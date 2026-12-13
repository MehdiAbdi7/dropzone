import type { CookieOptions, Response } from "express";
import jwt from "jsonwebtoken";
import { env, isProduction } from "../../config/env.js";
import type { Role } from "../../generated/prisma/client.js";

export const TOKEN_COOKIE = "token";

// httpOnly : le JavaScript de la page ne peut pas lire le jeton (protège d'un vol par XSS).
// sameSite lax : grâce au relais /api du front, le navigateur ne parle qu'à un seul domaine.
const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: "lax",
  path: "/",
};

// `tv` : le numéro de version des sessions du compte au moment de la connexion. Absent des jetons émis avant
// le lot 7 : il vaut alors 0, comme la colonne `users.token_version` de départ.
// `si` : quand la personne s'est connectée ; il suit le jeton à chaque renouvellement.
type TokenPayload = { sub: string; role: Role; tv?: number; si?: number; iat?: number };

const DAY = 24 * 60 * 60;
const SESSION = 7 * DAY;
const LONGEST_SESSION = 30 * DAY;

// En secondes : la durée du jeton à redonner, ou rien. Une fois par jour au plus, et jamais au-delà de trente jours après
// la connexion : un jeton volé finit toujours par mourir.
export function renewalSeconds({ since, issuedAt }: { since: number; issuedAt: number }, now: number): number | null {
  if (now - issuedAt < DAY) return null;
  const left = Math.min(SESSION, since + LONGEST_SESSION - now);
  return left > 0 ? left : null;
}

export function verifyToken(token: string): { id: number; role: Role; tokenVersion: number; since: number; issuedAt: number } | null {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as TokenPayload;
    return { id: Number(payload.sub), role: payload.role, tokenVersion: payload.tv ?? 0, since: payload.si ?? payload.iat ?? 0, issuedAt: payload.iat ?? 0 };
  } catch {
    return null;
  }
}

export function setTokenCookie(res: Response, userId: number, role: Role, tokenVersion: number, since = Math.floor(Date.now() / 1000), seconds = SESSION) {
  const token = jwt.sign({ role, tv: tokenVersion, si: since }, env.JWT_SECRET, { subject: String(userId), expiresIn: seconds });
  res.cookie(TOKEN_COOKIE, token, { ...cookieOptions, maxAge: seconds * 1000 });
}

export function clearTokenCookie(res: Response) {
  res.clearCookie(TOKEN_COOKIE, cookieOptions);
}
