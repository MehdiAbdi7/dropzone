import { describe, expect, it } from "vitest";
import { ofToday } from "./todayOrders";

describe("ofToday", () => {
  const orders = [{ businessDate: "2026-12-12" }, { businessDate: "2026-12-13" }];

  it("garde les commandes du jour à Alger, caisse ouverte ou non", () => {
    expect(ofToday(orders, new Date("2026-12-13T21:00:00Z"))).toEqual([orders[1]]);
  });

  it("change de jour à minuit à Alger, pas à minuit UTC", () => {
    expect(ofToday(orders, new Date("2026-12-12T23:30:00Z"))).toEqual([orders[1]]);
  });
});
