import { describe, expect, it } from "vitest";
import { countLabel, inOrder, itemsOf, orderFrom, pageFrom, pagesOf, PER_PAGE_TOUCH } from "./results";

describe("les pages", () => {
  it("ne montre jamais toute la liste d'un coup : 4 par 4, sans rien oublier ni répéter", () => {
    const items = Array.from({ length: 28 }, (_, index) => index);
    const { pages } = pagesOf(items.length, 1);
    expect(pages).toBe(7);
    expect(itemsOf(items, 2)).toEqual([4, 5, 6, 7]);
    expect(Array.from({ length: pages }, (_, index) => itemsOf(items, index + 1)).flat()).toEqual(items);
  });

  it("6 par 6 sur téléphone et tablette, pareil", () => {
    const items = Array.from({ length: 28 }, (_, index) => index);
    const { pages, detail } = pagesOf(items.length, 5, PER_PAGE_TOUCH);
    expect([pages, detail]).toEqual([5, "25 à 28 sur 28"]);
    expect(Array.from({ length: pages }, (_, index) => itemsOf(items, index + 1, PER_PAGE_TOUCH)).flat()).toEqual(items);
  });

  it("dit où l'on est, la dernière page comprise", () => {
    expect(pagesOf(28, 1).detail).toBe("1 à 4 sur 28");
    expect(pagesOf(28, 2).detail).toBe("5 à 8 sur 28");
    expect(pagesOf(27, 7).detail).toBe("25 à 27 sur 27");
    expect(pagesOf(29, 8).detail).toBe("29 sur 29");
  });

  it("compte aussi un modèle à la fois", () => {
    expect(pagesOf(70, 2, 1)).toEqual({ page: 2, pages: 70, detail: "2 sur 70" });
  });

  it("ramène une page qui n'existe pas à la dernière, et une liste vide à une seule page", () => {
    expect(pagesOf(28, 99).page).toBe(7);
    expect(pagesOf(0, 4)).toMatchObject({ page: 1, pages: 1 });
  });

  it("lit la page dans l'adresse, la première pour une valeur fausse", () => {
    expect([pageFrom("2"), pageFrom(null), pageFrom("abc"), pageFrom("-3"), pageFrom("2.7")]).toEqual([2, 1, 1, 1, 2]);
  });
});

describe("l'ordre", () => {
  const list = [
    { name: "iPhone 10", price: 3 },
    { name: "iPhone 9", price: 9 },
    { name: "iPhone SE", price: 3 },
  ];
  const names = (order: Parameters<typeof inOrder>[1]) => inOrder(list, order, (one) => one.price).map((one) => one.name);

  it("part du plus cher ; à prix égal, par nom", () => {
    expect(names(null)).toEqual(["iPhone 9", "iPhone 10", "iPhone SE"]);
    expect(names("price")).toEqual(["iPhone 10", "iPhone SE", "iPhone 9"]);
  });

  it("range les nombres d'un nom comme des nombres, sans toucher à la liste reçue", () => {
    expect(names("name")).toEqual(["iPhone 9", "iPhone 10", "iPhone SE"]);
    expect(names("name-desc")).toEqual(["iPhone SE", "iPhone 10", "iPhone 9"]);
    expect(list[0].name).toBe("iPhone 10");
  });

  it("se lit dans l'adresse ; `null` pour un mot absent ou inconnu", () => {
    expect([orderFrom("decroissant"), orderFrom("croissant"), orderFrom("a-z"), orderFrom("z-a"), orderFrom("autre"), orderFrom(null)]).toEqual(["price-desc", "price", "name", "name-desc", null, null]);
  });
});

describe("le nombre de résultats", () => {
  it("se dit avec le nom de ce qu'on compte", () => {
    expect([countLabel("laptop", 11), countLabel("tablet", 1), countLabel("phone", 28), countLabel("accessory", 20)]).toEqual(["11 PC", "1 tablette", "28 smartphones", "20 accessoires"]);
  });
});
