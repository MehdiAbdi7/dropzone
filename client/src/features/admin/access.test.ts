import { describe, expect, it } from "vitest";
import { canAccess, canEdit, editableOffline, homeFor, isBackOffice } from "./access";

// Les droits à l'écran (04/12) : tout le personnel regarde presque tout, chacun modifie les pages de son métier.
// Reflet de la table de l'API : ici on ne fait que choisir quoi afficher, c'est l'API qui protège vraiment.
const STAFF = ["seller", "order_manager", "technician"] as const;
type Right = "E" | "V" | "";
// E : modifie. V : regarde seulement. Vide : fermé. Colonnes : vendeur, responsable commande, technicien.
const PAGES: [string, Right, Right, Right][] = [
  ["/admin", "E", "E", "E"],
  ["/admin/compte", "E", "E", "E"],
  ["/admin/reparations/3", "E", "V", "E"],
  ["/admin/vente", "E", "E", "V"],
  ["/admin/echange", "E", "V", "V"],
  ["/admin/reglages", "", "", ""],
  ["/admin/facture/12", "E", "E", ""],
  ["/admin/caisse", "E", "V", ""],
  ["/admin/livraisons", "V", "E", "V"],
  ["/admin/commandes/12", "V", "E", "V"],
  ["/admin/catalogue/modeles/3", "V", "V", "V"],
  ["/admin/produits", "V", "V", "V"],
  ["/admin/produits/7", "V", "V", "V"],
  ["/admin/reprises", "V", "V", "E"],
  ["/admin/pieces", "V", "V", "E"],
  ["/admin/clients", "V", "V", ""],
  ["/admin/produits/nouveau", "", "", ""],
  ["/admin/historique", "", "", ""],
  ["/admin/depenses", "", "", ""],
  ["/admin/comptes", "", "", ""],
  ["/admin/accueil", "", "", ""],
  ["/admin/listes", "", "", ""],
  ["/admin/categories", "", "", ""],
  ["/admin/modeles", "", "", ""],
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

  it.each(PAGES.map(([path]) => path))("le responsable magasin, sur %s : tout sauf Réglages, Dépenses et Comptes", (path) => {
    const open = !["/admin/reglages", "/admin/depenses", "/admin/comptes"].includes(path);
    expect(canAccess("store_manager", path)).toBe(open);
    expect(canEdit("store_manager", path)).toBe(open);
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
  it("envoie tout le personnel sur le tableau de bord, qui lui est ouvert", () => {
    for (const role of [...STAFF, "store_manager", "admin"] as const) {
      expect(homeFor(role), role).toBe("/admin");
      expect(canAccess(role, homeFor(role)), role).toBe(true);
    }
    expect(homeFor("customer")).toBe("/compte");
  });
});

describe("isBackOffice", () => {
  it("vrai pour le personnel, faux pour un client", () => {
    for (const role of [...STAFF, "store_manager", "admin"] as const) expect(isBackOffice(role), role).toBe(true);
    expect(isBackOffice("customer")).toBe(false);
  });
});

describe("sans réseau", () => {
  it("le travail du magasin se modifie", () => {
    for (const path of ["/admin/vente", "/admin/echange", "/admin/livraisons", "/admin/commandes/12", "/admin/reparations", "/admin/caisse"]) {
      expect(editableOffline(path), path).toBe(true);
    }
  });
  it("le reste se consulte seulement", () => {
    for (const path of ["/admin", "/admin/catalogue", "/admin/produits/7", "/admin/comptes", "/admin/reglages", "/admin/depenses", "/admin/pieces"]) {
      expect(editableOffline(path), path).toBe(false);
    }
  });
});
