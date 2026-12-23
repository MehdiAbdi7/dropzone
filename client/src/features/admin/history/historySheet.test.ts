import { describe, expect, it } from "vitest";
import type { History, HistoryOrder } from "@/features/admin/api/historyApi";
import { formatPrice } from "@/lib/format";
import { buildHistoryPdf } from "./historyPdf";
import { historySheet, pdfFileName, productsText, type SheetInput } from "./historySheet";

// Le contenu de la feuille de l'Historique (06/12), lu par la feuille imprimée ET par le PDF téléchargé.

const order = (over: Partial<HistoryOrder> = {}): HistoryOrder => ({
  id: 1,
  number: 1042,
  reference: "051226-03",
  dailyNumber: 3,
  payments: [{ method: "cash", amount: 100_000 }],
  products: [{ name: "iPhone 15", options: { Stockage: "128 Go", Couleur: "Noir" }, quantity: 1, gift: false }],
  tradeIns: [],
  reservationMode: null,
  advanceAmount: null,
  businessDate: "2026-12-05",
  type: "in_store",
  status: "picked_up",
  fullName: "Amine Bouzid",
  phone: "0555123456",
  total: 100_000,
  paid: 100_000,
  cashedOn: ["2026-12-05"],
  saleDate: "2026-12-05",
  profit: 20_000,
  discount: 0,
  methods: ["cash"],
  ...over,
});

const zeroMethods = { cash: 0, baridimob: 0, ccp: 0, card: 0 } as History["totals"]["byMethod"];
const channel = { collected: 0, salesCount: 0, revenue: 0, profit: 0, unknownCostSales: 0, discount: 0, returnFees: 0 };
const data: History = {
  from: "2026-12-01",
  to: "2026-12-31",
  totals: {
    collected: 100_000,
    byMethod: { ...zeroMethods, cash: 100_000 },
    byKind: { sale: 100_000, pickup: 0, delivery: 0, exchange: 0, correction: 0, return_fee: 0, repair: 0 },
    salesCount: 1,
    revenue: 100_000,
    profit: 20_000,
    unknownCostSales: 0,
    discount: 0,
    returnFees: 0,
  },
  channels: { in_store: { ...channel, collected: 100_000, salesCount: 1 }, delivery: channel, pickup: channel, exchange: channel, repair: channel },
  days: [],
  orders: [order()],
  ordersTruncated: false,
  repairs: [],
  changes: [],
};

const input = (over: Partial<SheetInput> = {}): SheetInput => ({
  sections: ["summary", "orders"],
  title: "Historique · Tous les canaux",
  subtitle: "Décembre 2026",
  filters: null,
  data,
  previous: undefined,
  versus: "vs novembre 2026",
  tab: undefined,
  orders: [order()],
  showProfit: true,
  ...over,
});

describe("historySheet", () => {
  it("range les parties dans un ordre fixe, quel que soit l'ordre des cases cochées", () => {
    const sheet = historySheet(input({ sections: ["orders", "summary"] }));
    expect(sheet.blocks.map((block) => block.title)).toEqual(["Bilan", "Ventes (1)"]);
  });

  it("sans le code des prix d'achat : aucune colonne ni ligne de bénéfice, et la feuille le dit", () => {
    const sheet = historySheet(input({ showProfit: false }));
    const text = JSON.stringify(sheet.blocks);
    expect(text).not.toContain("Bénéfice");
    expect(sheet.notes).toEqual(["Bénéfice non imprimé : le code des prix d'achat n'a pas été saisi."]);
  });

  it("le bilan ne montre plus ni charges ni bénéfice net : les dépenses ne sont pas dans cette version", () => {
    const rows = historySheet(input()).blocks[0].tables[0].rows.map((row) => row[0]);
    expect(rows).not.toContain("Charges de fonctionnement");
    expect(rows).not.toContain("Bénéfice net");
    expect(rows).toContain("Bénéfice");
  });

  it("le total du bénéfice dit « incomplet » quand un prix d'achat manque", () => {
    const sheet = historySheet(input({ orders: [order(), order({ id: 2, profit: null })] }));
    const foot = sheet.blocks[1].tables[0].foot!;
    expect(foot).toContain("incomplet");
  });

  it("la liste des ventes dit le produit, la date complète et le paiement, jamais le nom du client", () => {
    const sheet = historySheet(
      input({
        orders: [
          order({
            type: "pickup",
            reservationMode: "unlimited",
            advanceAmount: 5_000,
            payments: [
              { method: "baridimob", amount: 5_000 },
              { method: "cash", amount: 95_000 },
            ],
          }),
        ],
      }),
    );
    const table = sheet.blocks[1].tables[0];
    const [date, reference, product, channel, payment] = table.rows[0];
    expect([date, reference, channel]).toEqual(["05/12/2026", "051226-03", "Réservation avec avance"]);
    expect(product).toBe("iPhone 15, 128 Go, Noir ×1");
    expect(payment).toContain("Avance BaridiMob");
    expect(payment).toContain("+ Espèces");
    const text = JSON.stringify(sheet);
    expect(text).not.toContain("Amine");
    expect(text).not.toContain("0555123456");
  });

  it("une partie vide le dit au lieu d'un tableau vide", () => {
    const sheet = historySheet(input({ sections: ["days"] }));
    expect(sheet.blocks[0].empty).toBe("Aucun mouvement sur cette période.");
  });

  it("sous Réparations, la liste est celle des réparations rendues", () => {
    const sheet = historySheet(input({ tab: "repair" }));
    expect(sheet.blocks[1].title).toBe("Réparations rendues (0)");
  });
});

describe("la liste imprimée et le bilan", () => {
  const repair = { id: 1, reference: "R-051226-01", returnedOn: "2026-12-05", deviceName: "iPhone 12", paidAmount: 8_000, profit: 4_500 } as History["repairs"][number];

  it("sépare la livraison : la colonne « Articles » est celle du chiffre d'affaires", () => {
    const table = historySheet(input({ orders: [order({ type: "delivery", total: 100_600, shippingFee: 600 })] })).blocks[1].tables[0];
    expect(table.head.slice(5, 8)).toEqual(["Articles", "Livraison", "Total"]);
    expect(table.foot!.slice(5, 8)).toEqual([formatPrice(100_000), formatPrice(600), formatPrice(100_600)]);
    expect(table.numeric).toEqual([5, 6, 7, 8, 9]);
  });

  it("sans livraison payante : une seule colonne de total, et aucune note", () => {
    const block = historySheet(input()).blocks[1];
    expect(block.tables[0].head).not.toContain("Livraison");
    expect(block.notes).toEqual([]);
  });

  it("dit combien de ventes pas terminées le bilan compte en plus", () => {
    const reserved = order({ id: 2, status: "reserved", total: 50_000 });
    const [note] = historySheet(input({ data: { ...data, orders: [order(), reserved] } })).blocks[1].notes;
    expect(note).toContain(`1 vente(s) pas terminée(s) (avance payée, colis retourné) pour ${formatPrice(50_000)}`);
  });

  it("sous le Total, les réparations suivent les ventes ; sous un canal, non", () => {
    const withRepair = { ...data, repairs: [repair] };
    const total = historySheet(input({ data: withRepair })).blocks;
    expect(total.map((block) => block.title)).toEqual(["Bilan", "Ventes (1)", "Réparations rendues (1)"]);
    expect(total[2].tables[0].foot).toEqual(["Total", "", "", formatPrice(8_000), formatPrice(4_500)]);
    expect(historySheet(input({ data: withRepair, tab: "in_store" })).blocks).toHaveLength(2);
  });

  it("écrit la référence et l'IMEI sous l'article", () => {
    const [product] = order().products;
    const text = productsText(order({ products: [{ ...product, condition: "refurbished", reference: "SMART0893", serialNumber: "356938035643809" }] }));
    expect(text).toBe("iPhone 15, 128 Go, Noir, Occasion ×1\nRéf. SMART0893 · IMEI 356938035643809");
  });
});

describe("pdfFileName", () => {
  it("sans accents ni espaces", () => {
    expect(pdfFileName(["Décembre 2026", "Réservations"])).toBe("historique-decembre-2026-reservations.pdf");
  });
});

describe("buildHistoryPdf", () => {
  it("fabrique un vrai PDF, sur plusieurs feuilles quand il y a beaucoup de commandes", () => {
    const many = Array.from({ length: 120 }, (_, index) => order({ id: index + 1, number: 1000 + index }));
    const doc = buildHistoryPdf(historySheet(input({ orders: many, sections: ["summary", "orders", "days"] })));
    // 120 commandes ne tiennent pas sur une feuille : le tableau continue sur les suivantes.
    expect(doc.getNumberOfPages()).toBeGreaterThan(1);
    // Un fichier PDF commence toujours par « %PDF ».
    expect(doc.output().startsWith("%PDF")).toBe(true);
  });
});

describe("un échange sur la feuille", () => {
  it("dit ce qui a été vendu, puis l'appareil repris et le prix donné au client", () => {
    const text = productsText(order({ type: "exchange", tradeIns: [{ modelName: "Apple iPhone 12", price: 40_000, received: { color: "Noir", options: { Stockage: "64 Go" }, grade: 8 } }] }));
    expect(text).toBe(`iPhone 15, 128 Go, Noir ×1\nRepris : Apple iPhone 12 · 64 Go, Noir (8/10) : ${formatPrice(40_000)}`);
  });

  it("dit si chaque article est neuf scellé ou d'occasion", () => {
    const [product] = order().products;
    const text = productsText(order({ products: [{ ...product, condition: "new" }, { ...product, condition: "refurbished", gift: true }] }));
    expect(text).toBe("iPhone 15, 128 Go, Noir, Neuf scellé ×1\niPhone 15, 128 Go, Noir, Occasion ×1 (offert)");
  });
});
