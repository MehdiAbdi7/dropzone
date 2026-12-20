// La durée d'un cycle de lumière (neon-pulse et neon-corner, hero-intro.css).
export const NEON_CYCLE_MS = 3200;

// L'instant de départ à donner à une pulsation pour qu'elle suive l'horloge commune, ou null si elle la suit déjà. Une
// animation CSS part quand son élément apparaît : sans ce calage, chaque néon monte et baisse à son propre moment (20/12).
// On vise le PROCHAIN début de cycle : d'ici là le néon reste allumé, ce qui est aussi le début du cycle, donc pas de saut.
export function syncedStart(start: number, delay: number, now: number): number | null {
  const offset = (((start + delay) % NEON_CYCLE_MS) + NEON_CYCLE_MS) % NEON_CYCLE_MS;
  if (Math.min(offset, NEON_CYCLE_MS - offset) < 1) return null;
  return Math.ceil(now / NEON_CYCLE_MS) * NEON_CYCLE_MS - delay;
}
