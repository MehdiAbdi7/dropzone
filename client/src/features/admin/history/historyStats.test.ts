import { describe, expect, it } from "vitest";
import type { HistoryOrder } from "@/features/admin/api/historyApi";
import { averageBasket, evolution, filterOrders, pageOf, unfinishedSales } from "./historyStats";

// Les calculs de l'Historique « version patron » (06/12), sans écran.

describe("evolution", () => {
  it("donne l'écart en pour cent avec la période d'avant, arrondi", () => {
    expect(evolution(112, 100)).toBe(12);
    expect(evolution(50, 200)).toBe(-75);
    expect(evolution(100, 100)).toBe(0);
  });

  it("ne divise jamais par zéro : sans rien avant, pas d'écart", () => {
    expect(evolution(100, 0)).toBeNull();
    expect(evolution(0, 0)).toBeNull();
  });

  it("garde le bon sens quand la période d'avant était négative (un bénéfice en perte)", () => {
    expect(evolution(50, -100)).toBe(150);
  });
});

describe("averageBasket", () => {
  it("divise le chiffre d'affaires par le nombre de ventes, arrondi au dinar", () => {
    expect(averageBasket(1000, 3)).toBe(333);
  });

  it("vaut 0 sans vente", () => {
    expect(averageBasket(0, 0)).toBe(0);
  });
});

const order = (id: number, status: HistoryOrder["status"], methods: HistoryOrder["methods"]): HistoryOrder => ({
  id,
  number: 1000 + id,
  reference: `061226-0${id}`,
  payments: [],
  products: [],
  reservationMode: null,
  advanceAmount: null,
  dailyNumber: id,
  businessDate: "2026-11-10",
  type: "in_store",
  status,
  fullName: `Client ${id}`,
  phone: "0555123456",
  total: 100,
  paid: 100,
  cashedOn: [],
  saleDate: "2026-12-05",
  profit: null,
  discount: 0,
  methods,
});

describe("filterOrders", () => {
  // Le serveur envoie les plus récentes d'abord.
  const orders = [order(3, "picked_up", ["cash"]), order(2, "cancelled", []), order(1, "collected", ["ccp", "cash"])];
  const period = (list: HistoryOrder[]) => ({ orders: list, from: "2026-12-01", to: "2026-12-31" });
  const ids = (list: HistoryOrder[]) => list.map((item) => item.id);

  it("ne garde que les ventes terminées, les plus récentes d'abord", () => {
    expect(ids(filterOrders(period([...orders, order(4, "reserved", ["baridimob"])]), { sort: "newest" }))).toEqual([3, 1]);
  });

  it("met les plus anciennes d'abord sur demande, sans toucher à la liste reçue", () => {
    expect(ids(filterOrders(period(orders), { sort: "oldest" }))).toEqual([1, 3]);
    expect(ids(orders)).toEqual([3, 2, 1]);
  });

  it("suit la date du paiement, comme le bilan : une commande payée le mois d'après n'y est pas", () => {
    const later = { ...order(5, "collected", ["cash"]), saleDate: "2027-01-02" };
    expect(ids(filterOrders(period([later, ...orders]), { sort: "newest" }))).toEqual([3, 1]);
  });

  it("met à part ce que le bilan compte sans que la vente soit terminée", () => {
    expect(ids(unfinishedSales(period([order(4, "reserved", ["baridimob"]), { ...order(6, "pending", []), saleDate: null }, orders[0]])))).toEqual([4]);
  });
});

describe("pageOf", () => {
  const list = Array.from({ length: 45 }, (_, index) => index + 1);

  it("découpe en pages de 20", () => {
    expect(pageOf(list, 1)).toEqual({ rows: list.slice(0, 20), page: 1, pages: 3, count: 45 });
    expect(pageOf(list, 3).rows).toEqual([41, 42, 43, 44, 45]);
  });

  it("ramène une page qui n'existe plus (filtre plus étroit) à la dernière", () => {
    expect(pageOf(list.slice(0, 5), 3)).toEqual({ rows: [1, 2, 3, 4, 5], page: 1, pages: 1, count: 5 });
  });

  it("a une page, vide, sans rien", () => {
    expect(pageOf([], 1)).toEqual({ rows: [], page: 1, pages: 1, count: 0 });
  });
});
