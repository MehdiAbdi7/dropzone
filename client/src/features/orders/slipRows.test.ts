import { describe, expect, it } from "vitest";
import { formatPrice } from "@/lib/format";
import type { OrderDetail } from "@/types/api";
import { slipAvailable, slipRows } from "./slipRows";

// Ce que dit le bon de commande du site (lot 6) : le texte de l'image que le client enregistre.
const order = (over: Partial<OrderDetail> = {}): OrderDetail => ({
  number: 1017,
  reference: "151126-03",
  status: "pending",
  createdAt: "2026-11-15T17:44:00.000Z",
  type: "delivery",
  dailyNumber: 3,
  pickupDate: null,
  pickupTime: null,
  subtotal: 159_000,
  shippingFee: 0,
  total: 159_000,
  wilaya: "Alger",
  commune: "Ouled Fayet",
  items: [
    { reference: "S25-512", name: "Galaxy S25+", options: { Stockage: "512 Go", Couleur: "Mint" }, condition: "new", conditionReport: null, warrantyMonths: 6, unitPrice: 159_000, quantity: 1, isGift: false },
  ],
  ...over,
});

describe("slipRows", () => {
  it("une livraison : l'adresse, la livraison offerte, le total, à payer à la livraison", () => {
    const rows = slipRows(order());
    expect(rows).toMatchObject({
      title: "BON DE COMMANDE",
      number: "151126-03",
      where: "Livraison à Ouled Fayet, Alger",
      shipping: "Offerte",
      total: formatPrice(159_000),
      payNote: "À payer à la livraison",
    });
    expect(rows.items).toEqual([{ title: "1 × Galaxy S25+", detail: "Neuf scellé · 512 Go, Mint · Garantie 6 mois", price: formatPrice(159_000) }]);
  });

  it("des frais de livraison s'écrivent en dinars", () => {
    expect(slipRows(order({ shippingFee: 600, total: 159_600 })).shipping).toBe(formatPrice(600));
  });

  it("un retrait : le créneau, pas de ligne de livraison, à payer au magasin", () => {
    const rows = slipRows(order({ type: "pickup", pickupDate: "2026-11-16", pickupTime: "15:30", wilaya: null, commune: null }));
    expect(rows.where).toMatch(/^Réservation au magasin /);
    expect(rows.shipping).toBeNull();
    expect(rows.payNote).toBe("À payer au magasin");
  });

  it("une commande terminée ne dit plus « à payer » mais « payé »", () => {
    expect(slipRows(order({ status: "delivered" })).payNote).toBe("Payé à la livraison");
    expect(slipRows(order({ status: "collected" })).payNote).toBe("Payé à la livraison");
    expect(slipRows(order({ type: "pickup", status: "picked_up" })).payNote).toBe("Payé au magasin");
  });

  const unlimited = (over: Partial<OrderDetail> = {}) =>
    order({ type: "pickup", status: "reserved", reservationMode: "unlimited", total: 159_000, advanceAmount: 20_000, ...over });

  it("réservation illimitée : l'avance par BaridiMob, puis le reste au magasin le jour de la venue", () => {
    expect(slipRows(unlimited()).payNote).toBe(
      `Avance à envoyer par BaridiMob : ${formatPrice(20_000)}. Reste à payer au magasin le jour de votre venue : ${formatPrice(139_000)}.`,
    );
    expect(slipRows(unlimited({ advancePaidAt: "2026-11-16T10:00:00.000Z" })).payNote).toBe(
      `Avance reçue par BaridiMob : ${formatPrice(20_000)}. Reste à payer au magasin le jour de votre venue : ${formatPrice(139_000)}.`,
    );
  });

  it("réservation illimitée récupérée : l'avance et le reste sont payés", () => {
    expect(slipRows(unlimited({ status: "picked_up", advancePaidAt: "2026-11-16T10:00:00.000Z" })).payNote).toBe(
      `Avance payée par BaridiMob : ${formatPrice(20_000)}. Reste payé au magasin : ${formatPrice(139_000)}.`,
    );
  });

  it("réservation illimitée récupérée sans avance reçue : tout a été payé au magasin", () => {
    expect(slipRows(unlimited({ status: "picked_up" })).payNote).toBe("Payé au magasin");
  });

  it("une réservation limitée se paye au magasin, sans avance", () => {
    expect(slipRows(order({ type: "pickup", status: "reserved", reservationMode: "two_days" })).payNote).toBe("À payer au magasin");
  });

  it("un article offert s'écrit « Offert »", () => {
    const rows = slipRows(order({ items: [{ ...order().items[0], isGift: true, unitPrice: 0 }] }));
    expect(rows.items[0].price).toBe("Offert");
  });

  it("dit que ce n'est pas une facture", () => {
    expect(slipRows(order()).footer).toMatch(/pas une facture/);
  });
});

describe("slipAvailable", () => {
  it("existe pour une livraison et un retrait en cours ou terminés", () => {
    for (const type of ["delivery", "pickup"] as const) {
      for (const status of ["pending", "confirmed", "shipped", "delivered", "reserved", "picked_up", "collected"] as const) {
        expect(slipAvailable({ type, status }), `${type} ${status}`).toBe(true);
      }
    }
  });

  it("n'existe pas pour une commande annulée, expirée ou retournée", () => {
    for (const status of ["cancelled", "expired", "returned"] as const) {
      expect(slipAvailable({ type: "delivery", status }), status).toBe(false);
    }
  });

  it("n'existe pas pour une vente au magasin ni un échange (leur papier est la facture)", () => {
    expect(slipAvailable({ type: "in_store", status: "picked_up" })).toBe(false);
    expect(slipAvailable({ type: "exchange", status: "picked_up" })).toBe(false);
  });
});

describe("Le bon d'une réservation illimitée dont l'avance est reçue (12/12)", () => {
  const received = { ...order({ type: "pickup", status: "reserved", reservationMode: "unlimited" }), advanceAmount: 20_000, advancePaidAt: "2026-11-16T10:00:00.000Z" };
  it("détaille l'avance reçue et le reste à payer", () => {
    const split = slipRows(received).split;
    expect(split?.advance.label).toBe("Avance reçue par BaridiMob");
    expect(split?.rest.label).toContain("Reste à payer au magasin");
    expect(split?.advance.amount).toContain("20");
  });
  it("n'a pas ces lignes tant que l'avance n'est pas reçue", () => {
    expect(slipRows({ ...received, advancePaidAt: null }).split).toBeNull();
  });
});
