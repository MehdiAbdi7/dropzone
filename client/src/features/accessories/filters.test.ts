import { describe, expect, it } from "vitest";
import type { AccessoryCatalog, AccessoryItem } from "@/types/api";
import { accessoryHint, appliedFilters, filtersHref, findAccessories, makerOptions, nearestPrice, NO_FILTER, readFilters, typeChips, typeTiles } from "./filters";

const item = (over: Partial<AccessoryItem>): AccessoryItem => ({
  name: "Produit",
  slug: "produit",
  image: null,
  type: "chargeurs",
  maker: null,
  minPrice: 1000,
  hasRange: false,
  inStock: true,
  options: {},
  ...over,
});

const catalog: AccessoryCatalog = {
  category: { name: "Accessoires", slug: "accessoires" },
  types: [
    { id: 1, photos: [], name: "Chargeurs", slug: "chargeurs", makers: [{ name: "Anker", slug: "anker", logoUrl: null }, { name: "Apple", slug: "apple", logoUrl: null }] },
    { id: 2, photos: [], name: "Câbles", slug: "cables", makers: [{ name: "Anker", slug: "anker", logoUrl: null }] },
    { id: 3, photos: [], name: "Incassable Écran", slug: "incassable-ecran", makers: [] },
  ],
  products: [
    item({ name: "Bloc Anker", type: "chargeurs", maker: { name: "Anker", slug: "anker" }, minPrice: 3000 }),
    item({ name: "Bloc Apple", type: "chargeurs", maker: { name: "Apple", slug: "apple" }, minPrice: 9000 }),
    item({ name: "Câble Anker", type: "cables", maker: { name: "Anker", slug: "anker" }, minPrice: 1500 }),
    item({ name: "Verre Standard", type: "incassable-ecran", minPrice: 1000 }),
  ],
};

const params = (query: string) => new URLSearchParams(query);

const names = (filters: Partial<typeof NO_FILTER>) => findAccessories(catalog, { ...NO_FILTER, ...filters }).map((one) => one.name);

describe("l'adresse", () => {
  it("garde tous les filtres, et se relit pareil", () => {
    const filters = { type: "chargeurs", maker: "anker", budget: { min: 2000, max: 5000 }, order: "name" as const, available: true };
    const href = filtersHref("accessoires", filters, 2);
    expect(href).toBe("/boutique/accessoires?type=chargeurs&marque=anker&tri=a-z&page=2&min=2000&max=5000");
    expect(readFilters(params(href.split("?")[1]), catalog)).toEqual(filters);
  });

  it("n'écrit que ce qui est choisi", () => {
    expect(filtersHref("accessoires", { type: "coques" })).toBe("/boutique/accessoires?type=coques");
    expect(filtersHref("accessoires", NO_FILTER)).toBe("/boutique/accessoires");
  });

  it("ouvre le premier type à l'arrivée, ou à la place d'un type inconnu", () => {
    const first = { ...NO_FILTER, type: "chargeurs" };
    expect(readFilters(params(""), catalog)).toEqual(first);
    expect(readFilters(params("type=montres&marque=anker"), catalog)).toEqual({ ...first, maker: "anker" });
    // Un type sans aucun article n'a rien à montrer.
    expect(readFilters(params(""), { ...catalog, products: catalog.products.slice(2) }).type).toBe("cables");
    expect(readFilters(params(""), { ...catalog, products: [] })).toEqual(NO_FILTER);
  });

  it("ramène à Toutes une marque inconnue ou que le type n'a pas", () => {
    expect(readFilters(params("type=cables&marque=apple"), catalog)).toEqual({ ...NO_FILTER, type: "cables" });
    expect(readFilters(params("marque=xiaomi"), catalog).maker).toBeNull();
  });
});

describe("findAccessories", () => {
  it("va du plus cher au moins cher au départ, ou dans l'ordre choisi", () => {
    expect(names({})).toEqual(["Bloc Apple", "Bloc Anker", "Câble Anker", "Verre Standard"]);
    expect(names({ order: "price" })).toEqual(["Verre Standard", "Câble Anker", "Bloc Anker", "Bloc Apple"]);
    expect(names({ order: "name" })[0]).toBe("Bloc Anker");
  });

  it("filtre par type, par marque (tous types ensemble) et par budget", () => {
    expect(names({ type: "chargeurs" })).toEqual(["Bloc Apple", "Bloc Anker"]);
    expect(names({ maker: "anker" })).toEqual(["Bloc Anker", "Câble Anker"]);
    expect(names({ budget: { min: null, max: 2000 } })).toEqual(["Câble Anker", "Verre Standard"]);
  });

  it("met une rupture après tout le reste", () => {
    const products = [item({ name: "Épuisé", minPrice: 42_000, inStock: false }), item({ name: "En stock" })];
    expect(findAccessories({ ...catalog, products }, { ...NO_FILTER, available: false }).map((one) => one.name)).toEqual(["En stock", "Épuisé"]);
    // « Dispo », allumé d'office, l'écarte.
    expect(findAccessories({ ...catalog, products }, NO_FILTER).map((one) => one.name)).toEqual(["En stock"]);
  });
});

describe("les listes et les choix en cours", () => {
  const lines = (options: { label: string; detail: string }[]) => options.map(({ label, detail }) => [label, detail]);

  it("donnent une puce à chaque type qui a des articles, toujours à la même place", () => {
    const chips = (filters: Partial<typeof NO_FILTER>, products = catalog.products) => typeChips({ ...catalog, products }, { ...NO_FILTER, ...filters }).map(({ value, label, count }) => [value, label, count]);
    expect(chips({ type: "cables", maker: "anker" })).toEqual([["chargeurs", "Chargeurs", 2], ["cables", "Câbles", 1], ["incassable-ecran", "Incassable Écran", 1]]);
    // Un budget change les nombres, pas les puces : elles servent à se repérer.
    expect(chips({ budget: { min: 5000, max: null } }).map(([, , count]) => count)).toEqual([1, 0, 0]);
    expect(chips({}, catalog.products.slice(2)).map(([value]) => value)).toEqual(["cables", "incassable-ecran"]);
  });

  it("ne proposent que les marques qui ont un résultat, avec leur nombre", () => {
    expect(lines(makerOptions(catalog, NO_FILTER))).toEqual([["Toutes les marques", "4"], ["Anker", "2"], ["Apple", "1"]]);
    expect(lines(makerOptions(catalog, { ...NO_FILTER, type: "cables" }))).toEqual([["Toutes les marques", "1"], ["Anker", "1"]]);
  });

  it("pas de liste de marques pour un type qui n'en a pas (le champ disparaît)", () => {
    expect(makerOptions(catalog, { ...NO_FILTER, type: "incassable-ecran" })).toEqual([]);
  });

  it("donnent à une marque son logo de la bibliothèque, sauf si le back-office en a choisi un", () => {
    const types = [{ ...catalog.types[0], makers: [{ name: "Anker", slug: "anker", logoUrl: null }, { name: "Apple", slug: "apple", logoUrl: "https://res.cloudinary.com/x.png" }] }];
    expect(makerOptions({ ...catalog, types }, NO_FILTER).map((option) => option.logoUrl)).toEqual([null, "/brands/anker.svg", "https://res.cloudinary.com/x.png"]);
  });

  it("chaque choix s'enlève sans toucher aux autres ; le type a son propre champ", () => {
    const filters = { type: "chargeurs", maker: "anker", budget: { min: null, max: 5000 }, order: "name" as const };
    const applied = appliedFilters(catalog, filters);
    expect(applied.map(({ label }) => label)).toEqual(["Anker", expect.stringContaining("5"), "A à Z"]);
    expect(applied.map(({ without }) => appliedFilters(catalog, { ...filters, ...without }).length)).toEqual([2, 2, 2]);
    expect(appliedFilters(catalog, { ...NO_FILTER, type: "chargeurs" })).toEqual([]);
  });

  it("donne le prix le plus proche quand rien ne rentre dans le budget", () => {
    expect(nearestPrice(catalog, { ...NO_FILTER, budget: { min: 4000, max: 5000 } })).toBe(3000);
    expect(nearestPrice(catalog, NO_FILTER)).toBeNull();
  });
});

describe("accessoryHint", () => {
  it("compte les tailles d'écran", () => {
    const sizes = ["4,7 pouces", "5,4 pouces", "5,5 pouces", "5,8 pouces", "6,1 pouces", "6,2 pouces", "6,3 pouces", "6,4 pouces", "6,5 pouces", "6,6 pouces", "6,7 pouces", "6,8 pouces", "6,9 pouces"];
    expect(accessoryHint(item({ options: { "Taille de l'écran": sizes } }))).toBe("13 tailles d'écran");
  });

  it("compte les modèles", () => {
    expect(accessoryHint(item({ options: { Modèle: ["iPhone 15", "iPhone 16"], Couleur: ["Noir", "Bleu"] } }))).toBe("2 modèles");
  });

  it("donne deux valeurs avec « ou »", () => {
    expect(accessoryHint(item({ options: { Puissance: ["25 W", "45 W"] } }))).toBe("25 ou 45 W");
  });

  it("donne plus de deux valeurs de la première à la dernière", () => {
    expect(accessoryHint(item({ options: { Puissance: ["20 W", "30 W", "45 W", "65 W", "100 W"] } }))).toBe("De 20 à 100 W");
  });

  it("nomme les options quand il y en a plusieurs", () => {
    expect(accessoryHint(item({ options: { Câble: ["Lightning", "USB-C"], Puissance: ["20 W", "30 W"] } }))).toBe("Câble et puissance au choix");
    expect(accessoryHint(item({ options: { Câble: ["Lightning", "USB-C"], Format: ["A", "B"], Couleur: ["Noir", "Blanc"] } }))).toBe("Câble, format et couleur au choix");
  });

  it("écrit la seule valeur, ou rien", () => {
    expect(accessoryHint(item({ options: { Longueur: ["1 m"] } }))).toBe("1 m");
    expect(accessoryHint(item({ options: {} }))).toBe("");
  });
});

describe("typeTiles", () => {
  it("donne par type le nombre d'articles, le plus petit prix et la première photo", () => {
    const tiles = typeTiles({
      ...catalog,
      products: [
        item({ type: "chargeurs", minPrice: 3500 }),
        item({ type: "chargeurs", minPrice: 1500, image: "a.webp" }),
        item({ type: "cables", image: "b.webp" }),
      ],
    });
    expect(tiles).toEqual([
      { slug: "chargeurs", name: "Chargeurs", count: 2, minPrice: 1500, image: "a.webp", coverUrl: null, photos: [] },
      { slug: "cables", name: "Câbles", count: 1, minPrice: 1000, image: "b.webp", coverUrl: null, photos: [] },
    ]);
  });
});

describe("typeTiles, la photo", () => {
  it("prend celle d'un pack (bloc + câble) avant celle d'un article seul", () => {
    const [tile] = typeTiles({
      ...catalog,
      products: [item({ name: "Bloc Apple", image: "bloc.webp" }), item({ name: "Pack chargeur iPhone", image: "pack.webp" })],
    });
    expect(tile.image).toBe("pack.webp");
  });
});
