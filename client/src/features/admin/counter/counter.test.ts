import { describe, expect, it } from "vitest";
import { counterModes, emptyMode, modeFrom, MODES } from "./counter";

describe("les modes du comptoir", () => {
  it("lit le mode dans l'adresse, la vente par défaut", () => {
    expect(modeFrom("exchange")).toBe("exchange");
    expect(modeFrom("delivery")).toBe("delivery");
    expect(modeFrom(null)).toBe("sale");
    expect(modeFrom("n'importe quoi")).toBe("sale");
  });

  it("le responsable commande saisit une livraison ou une réservation, sans vente ni échange", () => {
    expect(counterModes("order_manager").map((item) => item.mode)).toEqual(["delivery", "pickup"]);
    for (const role of ["seller", "store_manager", "admin"] as const) expect(counterModes(role)).toEqual(MODES);
  });

  it("un mode fermé au rôle mène à son premier mode", () => {
    const allowed = counterModes("order_manager");
    expect(modeFrom(null, allowed)).toBe("delivery");
    expect(modeFrom("sale", allowed)).toBe("delivery");
    expect(modeFrom("pickup", allowed)).toBe("pickup");
  });

  it("chaque mode a sa saisie vide, l'échange avec un premier téléphone à reprendre", () => {
    for (const { mode } of MODES) expect(emptyMode(mode).lines).toEqual([]);
    expect(emptyMode("exchange").tradeIns).toHaveLength(1);
    expect(emptyMode("delivery").phone.fulfillment).toBe("delivery");
    expect(emptyMode("pickup").phone.fulfillment).toBe("pickup");
  });
});
