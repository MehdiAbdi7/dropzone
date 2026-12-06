import { describe, expect, it } from "vitest";
import type { HistoryOrder } from "@/features/admin/api/historyApi";
import { ALL, averageBasket, chartPoints, evolution, filterOrders, pageOf } from "./historyStats";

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

describe("chartPoints", () => {
  const days = [
    { date: "2026-11-03", collected: 500 },
    { date: "2026-11-01", collected: 200 },
  ];

  it("un mois : un point par jour, sans trou, dans l'ordre", () => {
    const points = chartPoints("month", "2026-11-01", "2026-11-30", days);
    expect(points).toHaveLength(30);
    expect(points.slice(0, 4)).toEqual([
      { key: "2026-11-01", label: "1", value: 200 },
      { key: "2026-11-02", label: "2", value: 0 },
      { key: "2026-11-03", label: "3", value: 500 },
      { key: "2026-11-04", label: "4", value: 0 },
    ]);
  });

  it("une année : douze mois, chacun la somme de ses jours", () => {
    const points = chartPoints("year", "2026-01-01", "2026-12-31", [...days, { date: "2026-02-10", collected: 40 }]);
    expect(points).toHaveLength(12);
    expect(points[1]).toEqual({ key: "2026-02", label: "févr.", value: 40 });
    expect(points[10]).toEqual({ key: "2026-11", label: "nov.", value: 700 });
  });

  it("un jour : pas de graphique", () => {
    expect(chartPoints("day", "2026-11-03", "2026-11-03", days)).toEqual([]);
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
  saleDate: null,
  profit: null,
  discount: 0,
  methods,
});

describe("filterOrders", () => {
  // Le serveur envoie les plus récentes d'abord.
  const orders = [order(3, "picked_up", ["cash"]), order(2, "cancelled", []), order(1, "collected", ["ccp", "cash"])];
  const ids = (list: HistoryOrder[]) => list.map((item) => item.id);

  it("garde tout, les plus récentes d'abord, sans filtre", () => {
    expect(ids(filterOrders(orders, { status: ALL, method: ALL, sort: "newest" }))).toEqual([3, 2, 1]);
  });

  it("filtre par statut et par moyen de paiement, même payé en deux fois", () => {
    expect(ids(filterOrders(orders, { status: "cancelled", method: ALL, sort: "newest" }))).toEqual([2]);
    expect(ids(filterOrders(orders, { status: ALL, method: "cash", sort: "newest" }))).toEqual([3, 1]);
    expect(ids(filterOrders(orders, { status: ALL, method: "ccp", sort: "newest" }))).toEqual([1]);
  });

  it("met les plus anciennes d'abord sur demande, sans toucher à la liste reçue", () => {
    expect(ids(filterOrders(orders, { status: ALL, method: ALL, sort: "oldest" }))).toEqual([1, 2, 3]);
    expect(ids(orders)).toEqual([3, 2, 1]);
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
