import { describe, expect, it } from "vitest";
import { estimatePurchasePrice } from "./estimatePurchasePrice.js";

describe("estimatePurchasePrice", () => {
  it("prend la part du prix de vente selon le type et l'état", () => {
    expect(estimatePurchasePrice(200_000, "phone", "new")).toBe(164_000);
    expect(estimatePurchasePrice(200_000, "phone", "refurbished")).toBe(148_000);
    expect(estimatePurchasePrice(100_000, "laptop", "refurbished")).toBe(72_000);
    expect(estimatePurchasePrice(4_000, "accessory", "new")).toBe(2_000);
  });

  it("arrondit à 500 DA pour un appareil et à 50 DA pour un petit article", () => {
    expect(estimatePurchasePrice(123_456, "phone", "new")).toBe(101_000);
    expect(estimatePurchasePrice(1_290, "accessory", "new")).toBe(650);
  });

  it("reste toujours sous le prix de vente, même au plus petit prix", () => {
    for (const price of [1_000, 12_600, 24_000, 55_000, 750_000]) {
      for (const kind of ["phone", "tablet", "laptop", "watch", "audiovisual", "accessory"] as const) {
        for (const condition of ["new", "refurbished"] as const) {
          const cost = estimatePurchasePrice(price, kind, condition);
          expect(cost).toBeGreaterThan(0);
          expect(cost).toBeLessThan(price);
        }
      }
    }
  });
});
