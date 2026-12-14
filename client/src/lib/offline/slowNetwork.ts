// Un réseau « connecté » où rien ne passe (15/12) : chaque lecture attendait 10 secondes avant de montrer la copie, pourtant
// gardée. Avec une copie, le serveur a 4 secondes ; ensuite, pendant 30 secondes, la copie est donnée tout de suite.
// Les mêmes idées que dans le service worker (public/sw.js), qui ne peut pas importer ce fichier.
export const KEPT_TIMEOUT_MS = 4000;
const STAY_SLOW = 30_000;

export function createSlowNetwork(now: () => number = Date.now) {
  let slowUntil = 0;
  return {
    isSlow: () => now() < slowUntil,
    // `timedOut` : la dernière lecture a-t-elle dépassé son délai ?
    note: (timedOut: boolean) => {
      slowUntil = timedOut ? now() + STAY_SLOW : 0;
    },
  };
}
