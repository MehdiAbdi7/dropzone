import { describe, expect, it } from "vitest";
import {
  CAROUSEL_SCROLL_QUIET_MS,
  PAGE_SCROLL_QUIET_MS,
  driftDelay,
  isUserScroll,
  loopStart,
  recenterDelay,
} from "./driftRules";

// Quand le carrousel dérive. Depuis le 02/12 la dérive est une animation de déplacement (`transform`) que le navigateur
// joue seul, au sous-pixel : elle n'écrit plus `scrollLeft` à chaque image, elle peut donc continuer pendant que la page
// défile. Seuls les gestes sur le carrousel l'arrêtent.
const calm = { paused: false, visible: true, reducedMotion: false, now: 10_000, holdUntil: 0 };

describe("driftDelay : dans combien de temps le carrousel peut avancer", () => {
  it("tout de suite quand rien ne l'en empêche", () => {
    expect(driftDelay(calm)).toBe(0);
  });

  it("jamais, sans échéance, sous la souris ou le clavier, hors écran, ou en mouvements réduits", () => {
    expect(driftDelay({ ...calm, paused: true })).toBeNull();
    expect(driftDelay({ ...calm, visible: false })).toBeNull();
    expect(driftDelay({ ...calm, reducedMotion: true })).toBeNull();
  });

  // La vidéo de Mehdi (25/11) : après un grand coup de doigt, la dérive repartait par-dessus l'élan.
  it("après un geste, à la fin de l'attente", () => {
    expect(driftDelay({ ...calm, holdUntil: calm.now + 800 })).toBe(800);
    expect(driftDelay({ ...calm, holdUntil: calm.now })).toBe(0);
  });
});

describe("recenterDelay : quand replacer le carrousel après un geste (une écriture de scrollLeft)", () => {
  const still = { touching: false, msSincePageScroll: 10_000 };

  it("tout de suite quand plus rien ne bouge", () => {
    expect(recenterDelay(still)).toBe(0);
  });

  // Sur iPhone (25/11), écrire scrollLeft sous un doigt ou pendant que la page défile gênait le geste.
  it("jamais sous un doigt posé ni pendant le défilement de la page", () => {
    expect(recenterDelay({ ...still, touching: true })).toBeGreaterThan(0);
    expect(recenterDelay({ ...still, msSincePageScroll: PAGE_SCROLL_QUIET_MS - 50 })).toBe(50);
  });

  it("l'élan d'un grand coup est attendu plus longtemps que celui de la page", () => {
    expect(CAROUSEL_SCROLL_QUIET_MS).toBeGreaterThan(PAGE_SCROLL_QUIET_MS);
  });
});

describe("loopStart : replacer la boucle sans que l'image bouge", () => {
  const period = 1000;

  it("garde la même vue, à une copie près", () => {
    for (const position of [0, 400, 1000, 1830.5, 2600]) {
      const { left, offset } = loopStart(position, period);
      const moved = (((left + offset - position) % period) + period) % period;
      expect(Math.min(moved, period - moved)).toBeCloseTo(0);
    }
  });

  it("remet le défilement au même endroit, avec de la marge des deux côtés, et un décalage dans une copie", () => {
    const { left, offset } = loopStart(2600, period);
    expect(left).toBe(750);
    expect(offset).toBeGreaterThanOrEqual(0);
    expect(offset).toBeLessThan(period);
  });

  it("un défilement en nombre entier, comme le navigateur l'écrit", () => {
    expect(Number.isInteger(loopStart(500, 1063.4).left)).toBe(true);
  });
});

describe("isUserScroll", () => {
  // Chaque écriture du carrousel déclenche elle-même un événement de défilement : il ne doit pas compter comme un geste.
  it("ne prend pas pour un geste un défilement que le carrousel vient d'écrire", () => {
    expect(isUserScroll(1500, 1500)).toBe(false);
    expect(isUserScroll(1500.4, 1500)).toBe(false);
  });

  it("reconnaît un déplacement venu du doigt, de la molette ou de l'élan", () => {
    expect(isUserScroll(1530, 1500)).toBe(true);
    expect(isUserScroll(1400, 1500)).toBe(true);
  });
});
