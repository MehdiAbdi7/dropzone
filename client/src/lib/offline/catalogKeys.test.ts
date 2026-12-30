import { describe, expect, it } from "vitest";
import { catalogKey, createGeneration, matchesText, searchKept, searchRepairs, variantQuery, withCatalogTimeout, type KeptHit } from "./catalogKeys";

const hit = (reference: string, productName: string, condition = "new", options: unknown = {}): KeptHit => ({ reference, productName, condition, options });
const entry = (category: string, hits: KeptHit[], extra = "") => ({
  key: `/admin/variants?category=${category}&limit=200&q=x${extra}`,
  body: { data: hits, meta: { total: hits.length } },
});

describe("catalogKey", () => {
  it("garde les lectures du sélecteur, avec des paramètres dans un ordre fixe", () => {
    expect(catalogKey("/categories")).toBe("/categories");
    expect(catalogKey("/series/smartphones/apple/iphone-15")).toBe("/series/smartphones/apple/iphone-15");
    expect(catalogKey({ url: "/series", params: { category: "smartphones" } })).toBe("/series?category=smartphones");
    const a = catalogKey({ url: "/admin/variants", params: { q: "iphone", category: "smartphones", condition: undefined, limit: 200 } });
    const b = catalogKey({ url: "/admin/variants", params: { limit: 200, category: "smartphones", q: "iphone" } });
    expect(a).toBe("/admin/variants?category=smartphones&limit=200&q=iphone");
    expect(a).toBe(b);
  });
  it("garde les pièces de l'atelier, pour répondre au client sans réseau", () => {
    expect(catalogKey({ url: "/admin/parts", params: { q: "" } })).toBe("/admin/parts");
    expect(catalogKey("/admin/part-categories")).toBe("/admin/part-categories");
    expect(catalogKey("/admin/part-devices")).toBe("/admin/part-devices");
    // Le journal montre des achats : l'API ne le donne qu'au Gérant.
    expect(catalogKey("/admin/parts/5/movements")).toBe("/admin/parts/5/movements");
    expect(catalogKey({ url: "/admin/parts", method: "POST" })).toBeNull();
  });
  it("garde les lectures des autres écrans du back-office, pour « Télécharger le back-office »", () => {
    for (const url of ["/admin/stats", "/admin/customers?page=1", "/admin/products/7", "/admin/catalog/series/9", "/admin/accounts", "/store/hours"]) {
      expect(catalogKey(url)).toBe(url);
    }
    expect(catalogKey("/admin/cost-pin")).toBeNull();
    expect(catalogKey("/auth/me")).toBeNull();
  });
  it("ignore tout le reste : écritures, achats d'une variante, autres routes", () => {
    expect(catalogKey({ url: "/admin/variants", method: "POST" })).toBeNull();
    expect(catalogKey("/admin/variants/12/arrivals")).toBeNull();
    expect(catalogKey("/admin/cash")).toBeNull();
    expect(catalogKey("/orders")).toBeNull();
  });
});

describe("les types d'accessoires", () => {
  it("garde la liste des types d'une catégorie", () => {
    expect(catalogKey("/accessories/accessoires")).toBe("/accessories/accessoires");
  });
  it("hors ligne, un type ne montre que ses produits", () => {
    const kept = [
      { key: "/admin/variants?category=accessoires&limit=200&type=coques", body: { data: [hit("CQ-1", "Coque")], meta: { total: 1 } } },
      { key: "/admin/variants?category=accessoires&limit=200&type=chargeurs", body: { data: [hit("CH-1", "Chargeur")], meta: { total: 1 } } },
    ];
    const query = variantQuery("/admin/variants?category=accessoires&limit=50&type=coques");
    expect(searchKept(kept, query).data.map((item) => item.reference)).toEqual(["CQ-1"]);
  });
});

describe("searchKept", () => {
  const kept = [
    entry("smartphones", [hit("IP-1", "iPhone 15 Pro Max", "new", { Stockage: "256 Go" }), hit("IP-2", "iPhone 15", "refurbished")]),
    entry("accessoires", [hit("CH-1", "Chargeur USB-C 20 W")]),
    // La même variante vue dans une autre recherche : comptée une fois.
    entry("smartphones", [hit("IP-1", "iPhone 15 Pro Max", "new", { Stockage: "256 Go" })], "&condition=new"),
  ];
  const ask = (q: string, over = {}) => searchKept(kept, { q, limit: 50, ...over });

  it("retrouve chaque mot tapé, sans accent ni majuscule, dans le nom, la référence ou les options", () => {
    expect(ask("IPHONE pro").data.map((item) => item.reference)).toEqual(["IP-1"]);
    expect(ask("256 go").data.map((item) => item.reference)).toEqual(["IP-1"]);
    expect(ask("ch-1").data.map((item) => item.reference)).toEqual(["CH-1"]);
  });
  it("sans mot : tout ce qui a été gardé, une fois chaque, rangé par nom", () => {
    expect(ask("").data.map((item) => item.reference)).toEqual(["CH-1", "IP-2", "IP-1"]);
    expect(ask("").meta.total).toBe(3);
  });
  it("filtre par catégorie et par état, et borne le nombre rendu", () => {
    expect(ask("", { category: "smartphones" }).data.map((item) => item.reference)).toEqual(["IP-2", "IP-1"]);
    expect(ask("", { condition: "refurbished" }).data.map((item) => item.reference)).toEqual(["IP-2"]);
    const limited = ask("", { limit: 1 });
    expect(limited.data).toHaveLength(1);
    expect(limited.meta.total).toBe(3);
  });
  it("ne rend rien pour un mot absent", () => {
    expect(ask("galaxy").data).toEqual([]);
  });
});

describe("withCatalogTimeout", () => {
  it("ajoute un délai de 10 secondes, à une adresse seule comme à une requête complète", () => {
    expect(withCatalogTimeout("/categories")).toEqual({ url: "/categories", timeout: 10_000 });
    expect(withCatalogTimeout({ url: "/series", params: { category: "smartphones" } })).toEqual({
      url: "/series",
      params: { category: "smartphones" },
      timeout: 10_000,
    });
  });
});

describe("createGeneration", () => {
  it("une écriture décidée avant l'oubli n'est plus acceptée après", () => {
    const generation = createGeneration();
    const seen = generation.now();
    expect(generation.same(seen)).toBe(true);
    generation.bump();
    expect(generation.same(seen)).toBe(false);
    expect(generation.same(generation.now())).toBe(true);
  });
});

describe("variantQuery", () => {
  it("relit les paramètres d'une clé", () => {
    expect(variantQuery("/admin/variants?category=smartphones&condition=new&limit=200&q=iphone")).toEqual({ q: "iphone", category: "smartphones", condition: "new", limit: 200 });
    expect(variantQuery("/admin/variants")).toEqual({ q: "", category: undefined, condition: undefined, limit: 50 });
  });
});

describe("les réparations hors ligne", () => {
  it("garde la liste de chaque onglet, les compteurs et les fiches, jamais la recherche de garantie", () => {
    expect(catalogKey({ url: "/admin/repairs", params: { stage: "new", q: "" } })).toBe("/admin/repairs?stage=new");
    expect(catalogKey("/admin/repairs/counts")).toBe("/admin/repairs/counts");
    expect(catalogKey("/admin/repairs/12")).toBe("/admin/repairs/12");
    expect(catalogKey("/admin/repairs/warranty?phone=0550")).toBeNull();
    expect(catalogKey({ url: "/admin/repairs", method: "POST" })).toBeNull();
  });

  it("cherche dans la liste gardée du même onglet, par nom, appareil, téléphone ou numéro", () => {
    const row = (reference: string, fullName: string, deviceName: string, phone: string) => ({ reference, fullName, deviceName, phone });
    const list = { data: [row("R-1001", "Amine Saïd", "iPhone 12", "0550 11 22 33"), row("R-1002", "Sara", "Galaxy S23", "0661000000")] };
    const ask = (q: string) => searchRepairs(list, q).data.map((one) => one.reference);
    expect(ask("said")).toEqual(["R-1001"]);
    expect(ask("galaxy")).toEqual(["R-1002"]);
    expect(ask("1002")).toEqual(["R-1002"]);
    expect(ask("0550112233")).toEqual(["R-1001"]);
    expect(ask("rien")).toEqual([]);
  });
});

describe("matchesText", () => {
  it("retrouve un nom, un numéro de suivi ou un téléphone, comme on le dit au comptoir", () => {
    const fields = ["R-H1-3", "Amine Saïd", "0550 11 22 33"];
    for (const q of ["", "h1-3", "said", "0550112233"]) expect(matchesText(q, fields)).toBe(true);
    expect(matchesText("sara", fields)).toBe(false);
  });
});
