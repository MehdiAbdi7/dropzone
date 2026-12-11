import { describe, expect, it } from "vitest";
import { describeOp, inScope, knownItems, type KnownItem } from "./pending";

const sale = { url: "/admin/sales", body: { fullName: "Amine", phone: "0550", lines: [{ reference: "IP15", quantity: 2 }, { reference: "COQ", quantity: 1, unitPrice: 800 }] } };
const delivery = { url: "/admin/orders", body: { fulfillment: "delivery", fullName: "Sara", phone: "0660", shippingFee: 600, lines: [{ reference: "COQ", quantity: 1 }] } };
const pickup = { url: "/admin/orders", body: { fulfillment: "pickup", fullName: "Yanis", phone: "0770", lines: [{ reference: "COQ", quantity: 1 }] } };
const exchange = { url: "/admin/exchanges", body: { fullName: "Nadia", phone: "0551", lines: [{ reference: "IP15", quantity: 1 }], tradeIns: [{ price: 50_000 }] } };
const repair = { url: "/admin/repairs", body: { fullName: "Karim", phone: "0661", deviceName: "iPhone 12", issue: "Écran cassé", laborPrice: 3000 } };

const known = new Map<string, KnownItem>([
  ["IP15", { productName: "iPhone 15", options: { Stockage: "128 Go" }, price: 120_000 }],
  ["COQ", { productName: "Coque", options: {}, price: 1000 }],
]);

describe("inScope", () => {
  const all = [sale, delivery, pickup, exchange, repair];
  it("donne à chaque page ses enregistrements", () => {
    expect(all.filter((op) => inScope(op, "store"))).toEqual([sale]);
    expect(all.filter((op) => inScope(op, "delivery"))).toEqual([delivery]);
    expect(all.filter((op) => inScope(op, "pickup"))).toEqual([pickup]);
    expect(all.filter((op) => inScope(op, "exchange"))).toEqual([exchange]);
    expect(all.filter((op) => inScope(op, "repair"))).toEqual([repair]);
    expect(all.filter((op) => inScope(op, "all"))).toEqual(all);
  });
});

describe("describeOp", () => {
  it("nomme les articles d'une vente et prend le prix négocié quand il y en a un", () => {
    expect(describeOp(sale, known)).toEqual({
      title: "Vente au magasin",
      client: "Amine · 0550",
      items: [
        { label: "2 × iPhone 15 (128 Go)", amount: 240_000 },
        { label: "1 × Coque", amount: 800 },
      ],
      total: { label: "Total", amount: 240_800 },
    });
  });

  it("ajoute les frais de livraison saisis", () => {
    const summary = describeOp(delivery, known);
    expect(summary.title).toBe("Livraison");
    expect(summary.items.at(-1)).toEqual({ label: "Frais de livraison", amount: 600 });
    expect(summary.total).toEqual({ label: "Total", amount: 1600 });
  });

  it("retire les téléphones repris pour un échange", () => {
    const summary = describeOp(exchange, known);
    expect(summary.items.at(-1)).toEqual({ label: "Produit repris", amount: -50_000 });
    expect(summary.total).toEqual({ label: "Différence", amount: 70_000 });
  });

  it("montre l'appareil et la panne d'une réparation", () => {
    expect(describeOp(repair, known)).toEqual({
      title: "Réparation",
      client: "Karim · 0661",
      items: [{ label: "iPhone 12 : Écran cassé", amount: 3000 }],
      total: null,
    });
  });

  it("garde la référence de l'article et ne donne pas de total quand son prix est inconnu", () => {
    const summary = describeOp(sale, new Map());
    expect(summary.items[0]).toEqual({ label: "2 × IP15", amount: null });
    expect(summary.total).toBeNull();
  });
});

describe("knownItems", () => {
  it("retrouve les articles par référence dans les recherches gardées", () => {
    const hit = { reference: "IP15", productName: "iPhone 15", options: {}, price: 120_000 };
    expect(knownItems([{ data: [hit] }, { data: [hit] }, null]).get("IP15")).toEqual(hit);
  });
});
