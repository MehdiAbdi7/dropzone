import { describe, expect, it } from "vitest";
import { sinceOpening } from "./sinceOpening";

const order = (id: number, createdAt: string) => ({ id, createdAt });

describe("sinceOpening", () => {
  const orders = [order(3, "2026-12-09T15:00:00.000Z"), order(2, "2026-12-09T08:00:00.000Z"), order(1, "2026-12-08T17:00:00.000Z")];

  it("garde les commandes faites depuis l'ouverture de la caisse, dans le même ordre", () => {
    expect(sinceOpening(orders, "2026-12-09T08:00:00.000Z").map((one) => one.id)).toEqual([3, 2]);
  });
  it("ne rend rien quand la caisse n'a pas été ouverte", () => {
    expect(sinceOpening(orders, undefined)).toEqual([]);
  });
});
