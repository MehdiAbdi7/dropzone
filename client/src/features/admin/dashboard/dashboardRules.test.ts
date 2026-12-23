import { describe, expect, it } from "vitest";
import { repairsWithStatus, todaysPickups, versusYesterday } from "./dashboardRules";

describe("todaysPickups", () => {
  it("garde les réservations du jour, de la plus tôt à la plus tard", () => {
    const orders = [
      { id: 1, pickupDate: "2026-12-04", pickupTime: "15:00" },
      { id: 2, pickupDate: "2026-12-05", pickupTime: "09:00" },
      { id: 3, pickupDate: "2026-12-04T00:00:00.000Z", pickupTime: "10:00" },
      { id: 4, pickupDate: null, pickupTime: null },
    ];
    expect(todaysPickups(orders, "2026-12-04").map((order) => order.id)).toEqual([3, 1]);
  });
});

describe("repairsWithStatus", () => {
  it("rend une liste vide quand aucune fiche n'a l'état demandé", () => {
    expect(repairsWithStatus([{ status: "received" as const }], "ready")).toEqual([]);
  });

  it("garde les fiches de l'état demandé", () => {
    const repairs = [
      { id: 1, status: "ready" as const },
      { id: 2, status: "quote" as const },
    ];
    expect(repairsWithStatus(repairs, "quote")).toEqual([{ id: 2, status: "quote" }]);
  });
});

describe("versusYesterday", () => {
  const colis = (value: number) => `${value} colis`;

  it("dit l'écart avec la veille, dans un sens ou dans l'autre", () => {
    expect(versusYesterday(12, 10, colis)).toEqual({ text: "2 colis de plus qu'hier", trend: 1 });
    expect(versusYesterday(3, 10, colis)).toEqual({ text: "7 colis de moins qu'hier", trend: -1 });
    expect(versusYesterday(5, 5, colis)).toEqual({ text: "comme hier", trend: 0 });
  });
});
