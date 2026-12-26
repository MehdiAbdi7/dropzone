import { describe, expect, it } from "vitest";
import { canAccess, canEdit, editableOffline, homeFor, isBackOffice } from "./access";

// Les droits à l'écran (16/12) : le Gérant a tout ; le Magasin, les Commandes et le Technicien n'ont que leur métier.
// Reflet de la table de l'API : ici on ne fait que choisir quoi afficher, c'est l'API qui protège vraiment.
const STAFF = ["store_manager", "order_manager", "seller", "technician"] as const;
type Right = "E" | "V" | "";
// E : modifie. V : regarde seulement. Vide : fermé. Colonnes : Magasin, Commandes, ancien vendeur, Technicien.
const PAGES: [string, Right, Right, Right, Right][] = [
  ["/admin", "", "E", "E", ""],
  ["/admin/compte", "E", "E", "E", "E"],
  ["/admin/magasin", "E", "", "", ""],
  ["/admin/reparations/3", "E", "V", "E", "E"],
  ["/admin/vente", "E", "E", "E", ""],
  ["/admin/echange", "E", "V", "E", ""],
  ["/admin/reglages", "", "", "", ""],
  ["/admin/facture/12", "E", "E", "E", ""],
  ["/admin/livraisons", "", "E", "V", ""],
  ["/admin/commandes/12", "", "E", "V", ""],
  ["/admin/catalogue/modeles/3", "V", "V", "V", ""],
  ["/admin/produits", "V", "V", "V", ""],
  ["/admin/produits/7", "V", "V", "V", ""],
  ["/admin/reprises", "", "V", "V", "E"],
  ["/admin/pieces", "V", "V", "V", "V"],
  ["/admin/clients", "V", "V", "V", ""],
  ["/admin/produits/nouveau", "", "", "", ""],
  ["/admin/statistiques", "", "", "", ""],
  ["/admin/comptes", "", "", "", ""],
  ["/admin/accueil", "", "", "", ""],
  ["/admin/listes", "", "", "", ""],
  ["/admin/categories", "", "", "", ""],
  ["/admin/modeles", "", "", "", ""],
];

const cases = PAGES.flatMap(([path, ...rights]) => STAFF.map((role, index) => [role, path, rights[index]!] as const));

describe("voir et modifier", () => {
  it.each(cases)("%s sur %s : « %s »", (role, path, right) => {
    expect(canAccess(role, path)).toBe(right !== "");
    expect(canEdit(role, path)).toBe(right === "E");
  });

  it.each(PAGES.map(([path]) => path))("l'admin ouvre et modifie %s", (path) => {
    expect(canAccess("admin", path)).toBe(true);
    expect(canEdit("admin", path)).toBe(true);
  });

  it("un client n'ouvre rien du back-office", () => {
    for (const [path] of PAGES) {
      expect(canAccess("customer", path), path).toBe(false);
      expect(canEdit("customer", path), path).toBe(false);
    }
  });

  it("compare des segments entiers : /admin/vente-x n'est pas /admin/vente", () => {
    expect(canAccess("seller", "/admin/vente-x")).toBe(false);
    expect(canAccess("seller", "/admin/caisses")).toBe(false);
    expect(canAccess("seller", "/admin/vente/")).toBe(true);
  });
});

describe("homeFor", () => {
  it("le Magasin arrive au comptoir, le Technicien à l'atelier, les autres au tableau de bord", () => {
    expect(homeFor("admin")).toBe("/admin");
    expect(homeFor("order_manager")).toBe("/admin");
    expect(homeFor("store_manager")).toBe("/admin/vente");
    expect(homeFor("technician")).toBe("/admin/reparations");
    for (const role of [...STAFF, "admin"] as const) expect(canAccess(role, homeFor(role)), role).toBe(true);
    expect(homeFor("customer")).toBe("/compte");
  });
});

describe("isBackOffice", () => {
  it("vrai pour le personnel, faux pour un client", () => {
    for (const role of [...STAFF, "admin"] as const) expect(isBackOffice(role), role).toBe(true);
    expect(isBackOffice("customer")).toBe(false);
  });
});

describe("sans réseau", () => {
  it("le travail du magasin se modifie", () => {
    for (const path of ["/admin/vente", "/admin/echange", "/admin/livraisons", "/admin/commandes/12", "/admin/reparations"]) {
      expect(editableOffline(path), path).toBe(true);
    }
  });
  it("le reste se consulte seulement", () => {
    for (const path of ["/admin", "/admin/catalogue", "/admin/produits/7", "/admin/comptes", "/admin/reglages", "/admin/pieces"]) {
      expect(editableOffline(path), path).toBe(false);
    }
  });
});
