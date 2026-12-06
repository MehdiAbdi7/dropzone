import { describe, expect, it } from "vitest";
import { formatPrice } from "@/lib/format";
import { catalogSheet } from "./catalogSheet";
import { product, variant } from "./fixtures";

const money = formatPrice;
const options = { subtitle: "Tout le catalogue", showPurchase: false };

const phones = [
  product({
    id: 1,
    variants: [
      variant({ id: 1, options: { Stockage: "128 Go", Couleur: "Noir" }, price: 180000, stock: 3, reference: "51001", warrantyMonths: 12 }),
      variant({ id: 2, options: { Stockage: "256 Go" }, price: 200000, stock: 2, condition: "refurbished", grade: 2, batteryHealth: 89, withBox: true, defects: ["Rayure légère"] }),
    ],
  }),
  product({ id: 2, name: "iPhone 16", model: { id: 2, name: "iPhone 16" }, variants: [variant({ id: 3, price: 120000, stock: 1 })] }),
  product({ id: 3, name: "Chargeur 20 W", category: { id: 2, name: "Accessoires" }, brand: { id: 3, name: "Chargeurs" }, maker: "Anker", series: null, model: null, variants: [variant({ id: 4, price: 2500, stock: 10 })] }),
];

describe("catalogSheet", () => {
  const sheet = catalogSheet({ ...options, products: phones });

  it("un bloc par catégorie, un tableau par marque et série, puis le total général", () => {
    expect(sheet.blocks.map((block) => block.title)).toEqual(["Accessoires", "Smartphones", "Total général"]);
    const smartphones = sheet.blocks[1];
    expect(smartphones.tables).toHaveLength(1);
    expect(smartphones.tables[0].title).toBe("iPhone · iPhone 15");
    expect(sheet.blocks[0].tables[0].title).toBe("Chargeurs · Anker");
  });

  it("une ligne par variante : modèle une seule fois, variante, état, garantie, référence, stock, prix et valeur", () => {
    const table = sheet.blocks[1].tables[0];
    expect(table.head).toEqual(["Modèle", "Variante", "État", "Garantie", "Réf.", "Stock", "Prix", "Valeur"]);
    expect(table.rows[0]).toEqual(["iPhone 15 Pro", "128 Go, Noir", "Neuf", "12 mois", "51001", "3", money(180000), money(540000)]);
    expect(table.rows[1][0]).toBe("");
    expect(table.rows[1][2]).toBe("Occasion, grade 2, batterie 89 %\navec boîte\nDéfauts : Rayure légère");
  });

  it("le sous-total du tableau additionne le stock et la valeur", () => {
    const table = sheet.blocks[1].tables[0];
    expect(table.foot).toEqual(["Sous-total", "", "", "", "", "6", "", money(1060000)]);
  });

  it("le total général dit, par catégorie puis en tout, les produits, variantes, le stock et la valeur", () => {
    const total = sheet.blocks[2].tables[0];
    expect(total.head).toEqual(["Catégorie", "Produits", "Variantes", "Stock", "Valeur de vente"]);
    expect(total.rows).toEqual([
      ["Accessoires", "1", "1", "10", money(25000)],
      ["Smartphones", "2", "3", "6", money(1060000)],
    ]);
    expect(total.foot).toEqual(["Total", "3", "4", "16", money(1085000)]);
  });

  it("un produit sans variante reste visible", () => {
    const empty = catalogSheet({ ...options, products: [product({ variants: [] })] });
    expect(empty.blocks[0].tables[0].rows[0].slice(0, 2)).toEqual(["iPhone 15 Pro", "aucune variante"]);
  });

  it("sans produit : un message, pas de tableau", () => {
    const none = catalogSheet({ ...options, products: [] });
    expect(none.blocks).toHaveLength(1);
    expect(none.blocks[0].empty).toBe("Aucun produit choisi.");
  });
});

describe("avec le prix d'achat", () => {
  const withCost = [
    product({
      variants: [variant({ id: 1, price: 180000, purchasePrice: 150000, stock: 2 }), variant({ id: 2, price: 100000, purchasePrice: null, stock: 1 })],
    }),
  ];
  const sheet = catalogSheet({ products: withCost, subtitle: "x", showPurchase: true });

  it("ajoute la colonne Achat et son sous-total (les prix inconnus ne comptent pas)", () => {
    const table = sheet.blocks[0].tables[0];
    expect(table.head.at(-1)).toBe("Achat");
    expect(table.rows[0].at(-1)).toBe(money(150000));
    expect(table.rows[1].at(-1)).toBe("—");
    expect(table.foot?.at(-1)).toBe(money(300000));
  });

  it("le total général donne la valeur d'achat, la marge sur ce qui a un prix d'achat, et le dit pour le reste", () => {
    const total = sheet.blocks.at(-1)!.tables[0];
    expect(total.head).toEqual(["Catégorie", "Produits", "Variantes", "Stock", "Valeur de vente", "Valeur d'achat", "Marge"]);
    expect(total.foot).toEqual(["Total", "1", "2", "3", money(460000), money(300000), money(60000)]);
    expect(sheet.blocks.at(-1)!.notes).toEqual(["1 variante sans prix d'achat : elle n'entre ni dans la valeur d'achat ni dans la marge."]);
  });

  it("sans le prix d'achat demandé, aucune colonne ni mot de coût n'est écrit", () => {
    const plain = catalogSheet({ products: withCost, subtitle: "x", showPurchase: false });
    expect(JSON.stringify(plain.blocks)).not.toMatch(/Achat|achat|Marge/);
  });
});
