import { describe, expect, it } from "vitest";
import { buildTree, nodeState, preselect, productsOf, toggleNode, visibleProducts } from "./catalogPrint";
import { product, variant } from "./fixtures";

const products = [
  product({ id: 1, name: "iPhone 15 Pro" }),
  product({ id: 2, name: "iPhone 15", model: { id: 2, name: "iPhone 15" } }),
  product({ id: 3, name: "iPhone 14", series: { id: 2, name: "iPhone 14" }, model: { id: 3, name: "iPhone 14" } }),
  product({ id: 4, name: "Galaxy S24", brand: { id: 2, name: "Samsung" }, series: { id: 3, name: "Galaxy S" }, model: { id: 4, name: "Galaxy S24" } }),
  product({ id: 5, name: "Chargeur 20 W", category: { id: 2, name: "Accessoires" }, brand: { id: 3, name: "Chargeurs" }, maker: "Anker", series: null, model: null }),
  product({ id: 6, name: "Câble", category: { id: 2, name: "Accessoires" }, brand: null, series: null, model: null }),
];

describe("visibleProducts", () => {
  it("écarte les brouillons (produits et variantes) sauf si on les demande", () => {
    const list = [
      product({ id: 1, variants: [variant({ id: 1 }), variant({ id: 2, status: "draft" })] }),
      product({ id: 2, status: "draft" }),
    ];
    const kept = visibleProducts(list, false);
    expect(kept.map((p) => p.id)).toEqual([1]);
    expect(kept[0].variants.map((v) => v.id)).toEqual([1]);
    expect(visibleProducts(list, true)).toHaveLength(2);
  });
});

describe("buildTree", () => {
  const tree = buildTree(products);
  it("range par catégorie, marque, série puis produit", () => {
    expect(tree.map((node) => node.label)).toEqual(["Accessoires", "Smartphones"]);
    const phones = tree[1];
    expect(phones.children.map((node) => node.label)).toEqual(["iPhone", "Samsung"]);
    expect(phones.children[0].children.map((node) => node.label)).toEqual(["iPhone 14", "iPhone 15"]);
    expect(phones.children[0].children[1].children.map((node) => node.label)).toEqual(["iPhone 15", "iPhone 15 Pro"]);
  });
  it("un accessoire est rangé sous sa marque, un produit sans marque sous « Sans marque »", () => {
    const accessories = tree[0];
    expect(accessories.children.map((node) => node.label)).toEqual(["Chargeurs", "Sans marque"]);
    expect(accessories.children[0].children[0].label).toBe("Anker");
    expect(accessories.children[1].children[0].label).toBe("Sans série");
  });
  it("chaque nœud connaît tous les produits qu'il contient", () => {
    expect(tree[1].productIds.sort()).toEqual([1, 2, 3, 4]);
    expect(tree[1].children[0].productIds.sort()).toEqual([1, 2, 3]);
  });
});

describe("sélection", () => {
  const tree = buildTree(products);
  const phones = tree[1];
  it("cocher un niveau coche tout ce qu'il contient, le recocher le vide", () => {
    const all = toggleNode(phones, new Set());
    expect([...all].sort()).toEqual([1, 2, 3, 4]);
    expect(toggleNode(phones, all).size).toBe(0);
  });
  it("un nœud à moitié coché se complète au clic", () => {
    const some = new Set([1]);
    expect(nodeState(phones, some)).toBe("some");
    expect([...toggleNode(phones, some)].sort()).toEqual([1, 2, 3, 4]);
  });
  it("dit si un nœud est entièrement, en partie ou pas du tout coché", () => {
    expect(nodeState(phones, new Set([1, 2, 3, 4]))).toBe("all");
    expect(nodeState(phones, new Set([5]))).toBe("none");
  });
  it("ne touche pas aux produits choisis ailleurs", () => {
    expect([...toggleNode(phones, new Set([5]))].sort()).toEqual([1, 2, 3, 4, 5]);
  });
});

describe("preselect et productsOf", () => {
  it("coche d'avance ce que la page du catalogue regardait (catégorie, marque, série), ou tout sans filtre", () => {
    expect(preselect(products, { seriesId: 1 })).toEqual([1, 2]);
    expect(preselect(products, { brandId: 2 })).toEqual([4]);
    expect(preselect(products, { categoryId: 2 }).sort()).toEqual([5, 6]);
    expect(preselect(products, {})).toHaveLength(6);
  });
  it("garde les produits choisis, dans l'ordre de la liste", () => {
    expect(productsOf(products, new Set([4, 1])).map((p) => p.id)).toEqual([1, 4]);
  });
});
