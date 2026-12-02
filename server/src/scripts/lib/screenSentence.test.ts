import { describe, expect, it } from "vitest";
import { withInches } from "./screenSentence.js";

describe("withInches", () => {
  it("ajoute « pouces » après la taille", () => {
    expect(withInches("14 FHD")).toBe("14 pouces FHD");
    expect(withInches("15,6 FHD 144 Hz")).toBe("15,6 pouces FHD 144 Hz");
  });

  it("ne coupe jamais une taille qui dit déjà « pouces »", () => {
    expect(withInches("14 pouces OLED")).toBe("14 pouces OLED");
    expect(withInches("13,3 pouces FHD")).toBe("13,3 pouces FHD");
    expect(withInches("16pouces")).toBe("16pouces");
  });
});
