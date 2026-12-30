import { describe, expect, it } from "vitest";
import type { AdminOrderRow } from "@/features/admin/api/ordersApi";
import type { BoardColumn } from "@/features/admin/ui/StepBoard";
import { deliveryColumns, orderTime, reservationColumns } from "./boardColumns";

const order = (id: number, changes: Partial<AdminOrderRow>) => ({ id, status: "pending", ...changes }) as AdminOrderRow;
const ids = (columns: BoardColumn<AdminOrderRow>[]) => Object.fromEntries(columns.map((column) => [column.key, column.items.map((item) => item.id)]));

describe("deliveryColumns", () => {
  it("range chaque livraison dans la colonne de son étape, sans changer l'ordre reçu", () => {
    const orders = [order(4, {}), order(3, { status: "delivered" }), order(2, { status: "shipped" }), order(1, {}), order(5, { status: "confirmed" })];
    expect(ids(deliveryColumns(orders))).toEqual({ pending: [4, 1], confirmed: [5], shipped: [2], delivered: [3] });
  });

  it("garde les colonnes vides : le circuit se lit toujours en entier", () => {
    expect(deliveryColumns([]).map((column) => column.label)).toEqual(["À confirmer", "En préparation", "Expédiée", "Livrée"]);
  });
});

describe("reservationColumns", () => {
  const unlimited = (id: number, changes: Partial<AdminOrderRow> = {}) => order(id, { status: "reserved", reservationMode: "unlimited", ...changes });
  const twoDays = (id: number) => order(id, { status: "reserved", reservationMode: "two_days" });

  it("suit l'avance d'une réservation illimitée", () => {
    const orders = [unlimited(1), unlimited(2, { baridiSharedAt: "2026-12-22T10:00:00Z" }), unlimited(3, { baridiSharedAt: "2026-12-21T10:00:00Z", advancePaidAt: "2026-12-22T10:00:00Z" })];
    expect(ids(reservationColumns(orders, []))).toEqual({ call: [1], advance: [2], visit: [3] });
  });

  it("une réservation de deux jours attend d'être vue, puis attend le client", () => {
    expect(ids(reservationColumns([twoDays(1), twoDays(2)], [2]))).toEqual({ call: [1], advance: [], visit: [2] });
  });

  it("« Vu » ne fait pas avancer une réservation illimitée : le client n'est toujours pas appelé", () => {
    expect(ids(reservationColumns([unlimited(1)], [1])).call).toEqual([1]);
  });
});

describe("orderTime", () => {
  const now = Date.parse("2026-12-23T12:00:00Z");
  it("aujourd'hui : l'heure seule, à l'heure d'Alger", () => {
    expect(orderTime("2026-12-23T08:30:00Z", now)).toBe("09h30");
  });

  it("un autre jour : la date avec l'heure", () => {
    expect(orderTime("2026-12-22T13:23:00Z", now)).toBe("22/12 à 14h23");
  });

  it("le jour change à minuit à Alger, pas à minuit UTC", () => {
    expect(orderTime("2026-12-22T23:10:00Z", now)).toBe("00h10");
  });

  it("sans l'heure du serveur, la date est toujours écrite", () => {
    expect(orderTime("2026-12-23T08:30:00Z", undefined)).toBe("23/12 à 09h30");
  });
});
