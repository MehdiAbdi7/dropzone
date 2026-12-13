// Le laissez-passer des prix d'achat (13/12) : rendu par l'API pour un code juste, renvoyé avec chaque requête pour qu'elle
// joigne les prix. En mémoire seulement : recharger la page l'oublie.
export const UNLOCK_HEADER = "X-Cost-Unlock";

// Un peu moins que sa durée côté serveur (10 minutes) : on n'envoie pas un jeton sur le point d'expirer.
const LIFETIME = 9.5 * 60 * 1000;

let kept: { token: string; until: number } | null = null;

export function keepUnlock(token: string, now = Date.now()) {
  kept = { token, until: now + LIFETIME };
}

export function unlockToken(now = Date.now()): string | null {
  return kept && now < kept.until ? kept.token : null;
}
