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

  it("un bloc par catégorie, puis le total général", () => {
    expect(sheet.blocks.map((block) => block.title)).toEqual(["Accessoires", "Smartphones", "Total général"]);
    expect(sheet.blocks[0].tables[0].title).toBe("Chargeurs · Anker · Neufs");
  });

  it("neuf et occasion ne se mélangent jamais : pour chaque série, un tableau des neufs puis un tableau des occasions", () => {
    const titles = sheet.blocks[1].tables.map((table) => table.title);
    expect(titles).toEqual(["iPhone · iPhone 15 · Neufs", "iPhone · iPhone 15 · Occasions"]);
    for (const row of sheet.blocks[1].tables[0].rows) expect(row[2]).toMatch(/^Neuf/);
    for (const row of sheet.blocks[1].tables[1].rows) expect(row[2]).toMatch(/^Occasion/);
  });

  it("une ligne par variante : modèle, variante, état, garantie, référence, stock, prix et valeur", () => {
    const [news, used] = sheet.blocks[1].tables;
    expect(news.head).toEqual(["Modèle", "Variante", "État", "Garantie", "Réf.", "Stock", "Prix", "Valeur"]);
    expect(news.rows[0]).toEqual(["iPhone 15 Pro", "128 Go, Noir", "Neuf", "12 mois", "51001", "3", money(180000), money(540000)]);
    expect(news.rows[1][0]).toBe("iPhone 16");
    expect(used.rows[0][0]).toBe("iPhone 15 Pro");
    expect(used.rows[0][2]).toBe("Occasion, note 2/10, batterie 89 %\navec boîte\nDéfauts : Rayure légère");
  });

  it("le sous-total de chaque tableau additionne son stock et sa valeur", () => {
    const [news, used] = sheet.blocks[1].tables;
    expect(news.foot).toEqual(["Sous-total", "", "", "", "", "4", "", money(660000)]);
    expect(used.foot).toEqual(["Sous-total", "", "", "", "", "2", "", money(400000)]);
  });

  it("le total général sépare neuf et occasion pour chaque catégorie, puis donne le total", () => {
    const total = sheet.blocks[2].tables[0];
    expect(total.head).toEqual(["Catégorie", "Variantes", "Stock", "Valeur de vente"]);
    expect(total.rows).toEqual([
      ["Accessoires · Neufs", "1", "10", money(25000)],
      ["Smartphones · Neufs", "2", "4", money(660000)],
      ["Smartphones · Occasions", "1", "2", money(400000)],
    ]);
    expect(total.foot).toEqual(["Total", "4", "16", money(1085000)]);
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

  it("ajoute Achat (prix d'UN appareil) et Marge (tout le stock de la variante) à chaque ligne", () => {
    const table = sheet.blocks[0].tables[0];
    expect(table.head.slice(-2)).toEqual(["Achat", "Marge"]);
    expect(table.rows[0].slice(-2)).toEqual([money(150000), money(60000)]);
    expect(table.rows[1].slice(-2)).toEqual(["—", "—"]);
  });

  it("le sous-total du tableau donne la marge des variantes qui ont un prix d'achat", () => {
    expect(sheet.blocks[0].tables[0].foot?.at(-1)).toBe(money(60000));
  });

  it("le total général : leur vente moins leur achat donne leur marge, et la note dit ce qui reste dehors", () => {
    const total = sheet.blocks.at(-1)!.tables[0];
    expect(total.head).toEqual(["Catégorie", "Variantes", "Stock", "Valeur de vente", "Avec prix d'achat", "Leur vente", "Leur achat", "Leur marge"]);
    // 2 variantes, 3 en stock, 460 000 DA de vente ; une seule a un prix d'achat : 360 000 de vente, 300 000 d'achat, 60 000 de marge.
    expect(total.foot).toEqual(["Total", "2", "3", money(460000), "1 sur 2", money(360000), money(300000), money(60000)]);
    expect(360000 - 300000).toBe(60000);
    expect(sheet.blocks.at(-1)!.notes[0]).toContain(`${money(100000)} de valeur de vente sans marge connue`);
  });

  it("quand tous les prix d'achat sont connus : leur vente est toute la vente, aucune note", () => {
    const known = [product({ variants: [variant({ id: 1, price: 180000, purchasePrice: 150000, stock: 2 }), variant({ id: 2, price: 100000, purchasePrice: 70000, stock: 1 })] })];
    const total = catalogSheet({ products: known, subtitle: "x", showPurchase: true }).blocks.at(-1)!;
    expect(total.tables[0].foot).toEqual(["Total", "2", "3", money(460000), "2 sur 2", money(460000), money(370000), money(90000)]);
    expect(total.notes).toEqual([]);
  });

  it("sans le prix d'achat demandé, aucune colonne ni mot de coût n'est écrit", () => {
    const plain = catalogSheet({ products: withCost, subtitle: "x", showPurchase: false });
    expect(JSON.stringify(plain.blocks)).not.toMatch(/Achat|achat|Marge/);
  });
});

describe("catalogSheet, plusieurs séries", () => {
  it("une série après l'autre, et pour chacune ses neufs puis ses occasions", () => {
    const products = [
      product({ id: 1, name: "iPhone 15", variants: [variant({ id: 1 }), variant({ id: 2, condition: "refurbished", grade: 9 })] }),
      product({ id: 2, name: "iPhone 14", series: { id: 2, name: "iPhone 14" }, model: { id: 2, name: "iPhone 14" }, variants: [variant({ id: 3, condition: "refurbished", grade: 8 }), variant({ id: 4 })] }),
    ];
    const titles = catalogSheet({ ...options, products }).blocks[0].tables.map((table) => table.title);
    expect(titles).toEqual(["iPhone · iPhone 14 · Neufs", "iPhone · iPhone 14 · Occasions", "iPhone · iPhone 15 · Neufs", "iPhone · iPhone 15 · Occasions"]);
  });

  it("la note d'une occasion s'écrit « note 9/10 »", () => {
    const sheet = catalogSheet({ ...options, products: [product({ variants: [variant({ condition: "refurbished", grade: 9, batteryHealth: 85 })] })] });
    expect(sheet.blocks[0].tables[0].rows[0][2]).toBe("Occasion, note 9/10, batterie 85 %");
  });
});

describe("catalogSheet, alignement", () => {
  it("tous les tableaux de série ont exactement les mêmes largeurs de colonnes, qui font 100 %", () => {
    const products = [
      product({ id: 1, variants: [variant({ id: 1 }), variant({ id: 2, condition: "refurbished", grade: 9 })] }),
      product({ id: 2, name: "iPhone 14", series: { id: 2, name: "iPhone 14" }, model: { id: 2, name: "iPhone 14" }, variants: [variant({ id: 3 })] }),
    ];
    for (const showPurchase of [false, true]) {
      const tables = catalogSheet({ subtitle: "x", products, showPurchase }).blocks[0].tables;
      const widths = tables[0].widths as number[];
      expect(widths).toHaveLength(tables[0].head.length);
      expect(widths.reduce((a, b) => a + b, 0)).toBeCloseTo(100);
      for (const table of tables) expect(table.widths).toEqual(widths);
    }
  });
});
