import { describe, expect, it } from "vitest";
import { catalogKey } from "./catalogKeys";
import { drain, followUps, orderReads, readsFor, screensFor, workScreensFor } from "./download";

const TODAY = "2026-12-10";
const ROLES = ["admin", "store_manager", "order_manager", "technician"] as const;

describe("les écrans à télécharger", () => {
  it("l'admin a tous les écrans de travail et de gestion", () => {
    const screens = screensFor("admin");
    for (const path of ["/admin", "/admin/statistiques", "/admin/clients", "/admin/comptes"]) {
      expect(screens).toContain(path);
    }
  });
  it("un rôle n'a que les siens", () => {
    expect(screensFor("technician")).toEqual(["/admin/reparations", "/admin/pieces", "/admin/reprises", "/admin/compte"]);
    expect(workScreensFor("technician")).toEqual(["/admin/reparations", "/admin/pieces"]);
    expect(screensFor("store_manager")).not.toContain("/admin/comptes");
    expect(screensFor("store_manager")).toContain("/admin/vente");
  });
});

describe("les données à télécharger", () => {
  it("sont toutes des lectures que l'on sait garder", () => {
    for (const role of ROLES) {
      for (const url of readsFor(role, TODAY)) expect(catalogKey(url), url).not.toBeNull();
    }
  });
  it("l'admin garde le mois en cours et le précédent de l'historique", () => {
    const reads = readsFor("admin", TODAY);
    expect(reads).toContain("/admin/history?from=2026-12-01&to=2026-12-31&full=true");
    expect(reads).toContain("/admin/history?from=2026-11-01&to=2026-11-30");
  });
  it("aucune lecture refusée par l'API aux autres rôles", () => {
    const adminOnly = /^\/(admin\/(stats|expense|history|accounts|store)|stage)/;
    for (const role of ["order_manager", "technician"] as const) {
      expect(readsFor(role, TODAY).filter((url) => adminOnly.test(url))).toEqual([]);
    }
    expect(readsFor("technician", TODAY).filter((url) => /^\/admin\/(customers|cash|invoice)/.test(url))).toEqual([]);
  });
});

describe("ce qu'une réponse ajoute", () => {
  it("la liste des produits : chaque fiche, et toutes les autres pages d'un coup", () => {
    const list = (page: number) => ({ data: [{ id: 7 }], pagination: { page, pages: 3 } });
    expect(followUps("/admin/products?page=1&sort=recent", list(1))).toEqual(["/admin/products?page=2&sort=recent", "/admin/products?page=3&sort=recent", "/admin/products/7"]);
    expect(followUps("/admin/products?page=2&sort=recent", list(2))).toEqual(["/admin/products/7"]);
  });
  it("le sélecteur de produits : catégories, séries, puis les appareils de chaque modèle", () => {
    const categories = { data: [{ slug: "smartphones", kind: "phone", productCount: 0 }, { slug: "coques", kind: "accessory", productCount: 2 }, { slug: "vide", kind: "accessory", productCount: 0 }] };
    expect(followUps("/categories", categories)).toEqual([
      "/admin/variants?category=smartphones&limit=200",
      "/series?category=smartphones",
      "/admin/variants?category=coques&limit=200",
      "/accessories/coques",
      "/series?category=coques",
    ]);
    expect(followUps("/series?category=smartphones", { data: [{ brand: { slug: "apple" }, series: [{ slug: "iphone-15" }] }] })).toEqual(["/series/smartphones/apple/iphone-15"]);
    const series = { data: { models: [{ name: "iPhone 15" }] } };
    expect(followUps("/series/smartphones/apple/iphone-15", series)).toEqual(["/admin/variants?category=smartphones&limit=200&q=iPhone+15"]);
    expect(followUps("/accessories/coques", { data: { types: [{ slug: "silicone" }] } })).toEqual(["/admin/variants?category=coques&type=silicone&limit=200"]);
    // L'API refuse les appareils en vente au technicien : ses modèles et leurs couleurs seulement.
    expect(followUps("/categories", categories, "", "technician")).toEqual(["/series?category=smartphones", "/accessories/coques", "/series?category=coques"]);
    expect(followUps("/series/smartphones/apple/iphone-15", series, "", "technician")).toEqual([]);
  });
  it("les commandes : les fiches ouvertes, leurs photos et leur reçu à qui les traite", () => {
    expect(followUps("/admin/orders?limit=50&page=1", { data: [{ id: 1, status: "pending" }, { id: 2, status: "cancelled" }] })).toEqual(["/admin/orders/1"]);
    const order = { data: { photos: [{ id: 3 }], receipt: { uploadedAt: "x" } } };
    expect(followUps("/admin/orders/1", order)).toEqual(["/admin/orders/1/photos", "/admin/orders/1/receipt"]);
    expect(followUps("/admin/orders/1", order, "", "store_manager")).toEqual([]);
    expect(orderReads("store_manager")).toContain("/admin/sales/today");
    expect(orderReads("technician")).toEqual([]);
  });
  it("les clients : la page suivante et les commandes de chaque client", () => {
    expect(followUps("/admin/customers?page=2", { data: [{ id: 1 }], pagination: { page: 2, pages: 2 } })).toEqual(["/admin/customers/1/orders"]);
  });
  it("le catalogue descend jusqu'aux séries pour le Gérant, sans les anciennes pages du Rangement", () => {
    expect(followUps("/admin/catalog", { data: [{ id: 3 }] })).toEqual(["/admin/catalog/categories/3"]);
    const category = followUps("/admin/catalog/categories/3", { data: { category: { kind: "smartphone" }, brands: [{ id: 5 }] } });
    expect(category).toEqual(["/admin/catalog/brands/5"]);
    const series = { data: { series: [{ id: 9 }] } };
    expect(followUps("/admin/catalog/brands/5", series)).toEqual(["/admin/catalog/series/9"]);
    expect(followUps("/admin/catalog/brands/5", series, "", "store_manager")).toEqual([]);
  });
  it("chaque modèle donne ses couleurs, et chaque pièce son journal au Gérant seul", () => {
    expect(followUps("/admin/models", { data: [{ id: 4 }] })).toEqual(["/admin/models/4/colors"]);
    expect(followUps("/admin/models", { data: [{ id: 4 }] }, "", "technician")).toEqual([]);
    expect(followUps("/admin/parts", { data: [{ id: 2 }] })).toEqual(["/admin/parts/2/movements"]);
    expect(followUps("/admin/parts", { data: [{ id: 2 }] }, "", "technician")).toEqual([]);
  });
  it("tout ce qui est découvert se garde", () => {
    for (const url of ["/admin/parts/2/movements", "/admin/orders/4/photos", "/admin/orders/4/receipt"]) expect(catalogKey(url), url).toBe(url);
  });
});

describe("la file de lectures", () => {
  it("lit aussi ce qui est découvert en route, même par la dernière lecture", async () => {
    const reads = new Set(["a", "b", "c"]);
    const seen: string[] = [];
    await drain(reads, 3, async (read) => {
      if (read === "c") await new Promise((resolve) => setTimeout(resolve, 5));
      seen.push(read);
      if (read === "c") reads.add("d");
      if (read === "d") reads.add("e");
    });
    expect(seen.sort()).toEqual(["a", "b", "c", "d", "e"]);
  });
});

describe("les Statistiques et les ventes sans réseau", () => {
  it("garde Jour, 7 jours, Mois, Année et les canaux", () => {
    const reads = readsFor("admin", TODAY);
    for (const read of [
      "/admin/history?from=2026-12-10&to=2026-12-10&full=true",
      "/admin/history?from=2026-12-04&to=2026-12-10&full=true",
      "/admin/history?from=2026-01-01&to=2026-12-31&full=true",
      "/admin/statistics?from=2026-12-01&to=2026-12-31&type=delivery",
    ]) expect(reads).toContain(read);
  });
  it("ouvre chaque vente listée, ticket et garantie compris", () => {
    expect(followUps("/admin/history?from=a&to=b", { data: { orders: [{ id: 4 }] } })).toEqual(["/admin/orders/4"]);
    expect(followUps("/admin/customers/1/orders", { data: { orders: [{ id: 9 }] } })).toEqual(["/admin/orders/9"]);
  });
});

describe("la fenêtre de trois jours", () => {
  it("ne télécharge que les ventes récentes", () => {
    const orders = [
      { id: 1, createdAt: "2026-12-07T10:00:00.000Z" },
      { id: 2, createdAt: "2026-12-08T10:00:00.000Z" },
      { id: 3, createdAt: "2026-12-01T10:00:00.000Z", saleAt: "2026-12-10T10:00:00.000Z" },
    ];
    expect(followUps("/admin/history?from=a&to=b", { data: { orders } }, "2026-12-08")).toEqual(["/admin/orders/2", "/admin/orders/3"]);
  });
});
