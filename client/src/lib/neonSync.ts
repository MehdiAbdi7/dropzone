// Un aller-retour complet de la lumière, en ms : deux fois la durée de `--neon-breath` (hero-intro.css), qui va du creux au
// sommet puis revient.
export const NEON_CYCLE_MS = 4000;

// L'horloge commune part au départ réel du premier néon (`origin`), pas à une heure ronde : à l'ouverture, la lumière monte
// tout de suite au lieu d'attendre le cycle suivant (22/12).
export function followsClock(start: number, delay: number, origin: number): boolean {
  const offset = (((start + delay - origin) % NEON_CYCLE_MS) + NEON_CYCLE_MS) % NEON_CYCLE_MS;
  return Math.min(offset, NEON_CYCLE_MS - offset) < 1;
}

// L'instant de départ à donner à une pulsation pour qu'elle suive l'horloge commune, ou null si elle la suit déjà. Une
// animation CSS part quand son élément apparaît : sans ce calage, chaque néon monte et baisse à son propre moment (20/12).
// On le place au point où en sont déjà les autres (22/12). Avant, il attendait le cycle suivant : dans le carrousel des
// occasions, la photo changeait avant que son néon s'allume. Le saut ne se voit pas, il a lieu à la première image du néon.
export function syncedStart(start: number, delay: number, now: number, origin: number): number | null {
  if (followsClock(start, delay, origin)) return null;
  return origin + Math.floor((now - origin) / NEON_CYCLE_MS) * NEON_CYCLE_MS - delay;
}
