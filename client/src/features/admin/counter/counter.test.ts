import { describe, expect, it } from "vitest";
import { emptyMode, modeFrom, MODES } from "./counter";

describe("les modes du comptoir", () => {
  it("lit le mode dans l'adresse, la vente par défaut", () => {
    expect(modeFrom("exchange")).toBe("exchange");
    expect(modeFrom("delivery")).toBe("delivery");
    expect(modeFrom(null)).toBe("sale");
    expect(modeFrom("n'importe quoi")).toBe("sale");
  });

  it("chaque mode a sa saisie vide, l'échange avec un premier téléphone à reprendre", () => {
    for (const { mode } of MODES) expect(emptyMode(mode).lines).toEqual([]);
    expect(emptyMode("exchange").tradeIns).toHaveLength(1);
    expect(emptyMode("delivery").phone.fulfillment).toBe("delivery");
    expect(emptyMode("pickup").phone.fulfillment).toBe("pickup");
  });
});
