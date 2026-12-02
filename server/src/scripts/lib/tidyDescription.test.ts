import { describe, expect, it } from "vitest";
import { tidyDescription } from "./tidyDescription.js";

describe("tidyDescription", () => {
  it("remet la batterie en minuscule et annonce le système", () => {
    const before = "Puce A20 Pro, batterie Jusqu'à 45 h de lecture vidéo, connecteur USB-C. iOS. Disponible en neuf scellé.";
    expect(tidyDescription(before, "iOS")).toBe(
      "Puce A20 Pro, batterie jusqu'à 45 h de lecture vidéo, connecteur USB-C. Système : iOS. Disponible en neuf scellé.",
    );
  });

  it("garde un système qui contient des points, même en fin de texte", () => {
    expect(tidyDescription("Connecteur USB-C. Android 16 (One UI 8.5).", "Android 16 (One UI 8.5)")).toBe(
      "Connecteur USB-C. Système : Android 16 (One UI 8.5).",
    );
  });

  it("ne change pas un texte écrit à la main, ni un texte déjà corrigé", () => {
    const hand = "iOS rend ce téléphone simple à prendre en main.";
    expect(tidyDescription(hand, "iOS")).toBe(hand);
    const done = "Connecteur USB-C. Système : iOS.";
    expect(tidyDescription(done, "iOS")).toBe(done);
  });

  it("marche sans système connu", () => {
    expect(tidyDescription("Batterie 5000 mAh.", undefined)).toBe("Batterie 5000 mAh.");
  });
});
