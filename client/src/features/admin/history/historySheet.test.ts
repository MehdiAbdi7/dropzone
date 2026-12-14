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
    expenses: { operating: 8_000, stock: 0 },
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
    const sheet = historySheet(input({ sections: ["changes", "orders", "summary"] }));
    expect(sheet.blocks.map((block) => block.title)).toEqual(["Bilan", "Ventes (1)", "Modifications et suppressions"]);
  });

  it("sans le code des prix d'achat : aucune colonne ni ligne de bénéfice, et la feuille le dit", () => {
    const sheet = historySheet(input({ showProfit: false }));
    const text = JSON.stringify(sheet.blocks);
    expect(text).not.toContain("Bénéfice");
    expect(sheet.notes).toEqual(["Bénéfice non imprimé : le code des prix d'achat n'a pas été saisi."]);
  });

  it("sous Total, le bilan donne les charges et le bénéfice net ; sous un canal, rien (une dépense n'a pas de canal)", () => {
    const rows = (tab: SheetInput["tab"]) => historySheet(input({ tab })).blocks[0].tables[0].rows.map((row) => row[0]);
    expect(rows(undefined)).toContain("Charges de fonctionnement");
    expect(rows(undefined)).toContain("Bénéfice net");
    expect(rows("delivery")).not.toContain("Bénéfice net");
    const net = historySheet(input()).blocks[0].tables[0].rows.find((row) => row[0] === "Bénéfice net");
    expect(net?.[1]).toBe(formatPrice(12_000));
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
    expect([date, reference, channel]).toEqual(["05/12/2026", "051226-03", "Réservation illimitée"]);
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

describe("pdfFileName", () => {
  it("sans accents ni espaces", () => {
    expect(pdfFileName(["Décembre 2026", "Réservations"])).toBe("historique-decembre-2026-reservations.pdf");
  });
});

describe("buildHistoryPdf", () => {
  it("fabrique un vrai PDF, sur plusieurs feuilles quand il y a beaucoup de commandes", () => {
    const many = Array.from({ length: 120 }, (_, index) => order({ id: index + 1, number: 1000 + index }));
    const doc = buildHistoryPdf(historySheet(input({ orders: many, sections: ["summary", "orders", "days", "changes"] })));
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
});
