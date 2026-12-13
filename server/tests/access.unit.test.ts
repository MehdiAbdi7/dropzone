import { describe, expect, it } from "vitest";
import { ACCESS_RULES, roleCanCall, ruleAllows, ruleFor } from "../src/middlewares/access.js";

// Les droits (13/12), écrits en dur : toute modification de la table doit changer ce test aussi, donc passer par une
// décision. La matrice, elle, vérifie que le middleware applique la table.
type Role = "technician" | "seller" | "order_manager" | "store_manager";
const openTo = (role: Role, key: string) => {
  const [method, path] = key.split(" ") as [string, string];
  return roleCanCall(role, method, path.replace(/:[^/]+/g, "1"));
};
const SELLER_WRITES = [
  "POST /cash/open",
  "POST /cash/close",
  "POST /sales",
  "POST /exchanges",
  "POST /orders",
  "POST /models",
  "POST /choices",
  "POST /devices",
  "POST /orders/:id/invoice",
  "POST /cost-pin/verify",
  "POST /repairs",
  "POST /repairs/:id/status",
  "POST /repairs/:id/parts",
  "PATCH /repairs/:id",
  "PATCH /repairs/:id/parts/:lineId",
  "DELETE /repairs/:id/parts/:lineId",
  "POST /repairs/:id/replace",
];
const MANAGER_WRITES = [
  "POST /devices",
  "POST /orders/:id/invoice",
  "POST /cost-pin/verify",
  "PATCH /orders/:id/status",
  "POST /orders/:id/pickup",
  "POST /orders/:id/baridi-number",
  "POST /orders/:id/advance-received",
  "POST /orders/:id/receipt/refuse",
  "POST /orders/:id/collect",
  "POST /orders/:id/return",
];
const TECHNICIAN_WRITES = [
  "POST /cost-pin/verify",
  "POST /repairs",
  "POST /repairs/:id/status",
  "POST /repairs/:id/parts",
  "PATCH /repairs/:id",
  "PATCH /repairs/:id/parts/:lineId",
  "DELETE /repairs/:id/parts/:lineId",
  "POST /parts",
  "POST /parts/:id/arrivals",
  "PATCH /parts/:id",
];
const writesFor = (role: Role) => ACCESS_RULES.filter((rule) => rule.method !== "GET" && ruleAllows(rule, role)).map((rule) => `${rule.method} ${rule.path}`);
// La consultation (04/12) : ces lectures sont à tout le personnel, pour qu'aucun compte n'ait un back-office vide.
const STAFF_READS = [
  "/offline/versions",
  "/variants",
  "/models",
  "/models/screen-sizes",
  "/models/:id/colors",
  "/models/:id/colors/:color",
  "/choices",
  "/brands",
  "/accessory-makers",
  "/gift-options",
  "/catalog",
  "/catalog/categories/:id",
  "/catalog/brands/:id",
  "/catalog/series/:id",
  "/products",
  "/products/:id",
  "/trade-ins",
  "/orders",
  "/orders/:id",
  "/deliveries/summary",
];
describe("le contenu de la table", () => {
  it.each([
    ["seller", SELLER_WRITES],
    ["order_manager", MANAGER_WRITES],
    ["technician", TECHNICIAN_WRITES],
  ] as const)("le %s ne modifie que les pages de son métier", (role, expected) => {
    expect(writesFor(role).sort()).toEqual([...expected].sort());
  });

  it("le responsable magasin fait tout ce que font les autres employés", () => {
    for (const rule of ACCESS_RULES) expect(ruleAllows(rule, "store_manager"), `${rule.method} ${rule.path}`).toBe(true);
  });

  it.each(["PUT /cost-pin", "GET /accounts", "PUT /store/hours", "PUT /invoice-settings", "GET /expenses", "GET /stats/overview", "DELETE /orders/:id", "DELETE /products/:id"])(
    "ne donne pas %s au responsable magasin",
    (key) => expect(openTo("store_manager", key)).toBe(false),
  );

  it.each(STAFF_READS)("ouvre GET %s à tout le personnel, pas à un client", (path) => {
    const rule = ACCESS_RULES.find((candidate) => candidate.method === "GET" && candidate.path === path)!;
    for (const role of ["technician", "seller", "order_manager", "store_manager"] as const) expect(ruleAllows(rule, role), role).toBe(true);
    expect(ruleAllows(rule, "customer")).toBe(false);
  });

  it("réserve l'Historique au responsable magasin", () => {
    expect(openTo("store_manager", "GET /history")).toBe(true);
    for (const role of ["technician", "seller", "order_manager"] as const) expect(openTo(role, "GET /history"), role).toBe(false);
  });

  it("laisse passer une couleur écrite en toutes lettres, pas un mot à la place d'un numéro", () => {
    expect(roleCanCall("technician", "GET", "/models/3/colors/Noir%20Titane")).toBe(true);
    expect(roleCanCall("technician", "GET", "/orders/abc")).toBe(false);
  });

  it("ne nomme jamais l'admin dans la table : il passe toujours", () => {
    expect(ACCESS_RULES.some((rule) => rule.roles.includes("admin"))).toBe(false);
  });
});

// L'exception au nettoyage des coûts (18/11) : le vendeur voit le prix d'achat dans la recherche de produit,
// pour savoir jusqu'où négocier, et nulle part ailleurs.
describe("showsCost", () => {
  it("n'est posé que sur la recherche de variantes", () => {
    expect(ACCESS_RULES.filter((rule) => rule.showsCost).map((rule) => `${rule.method} ${rule.path}`)).toEqual(["GET /variants"]);
    expect(ruleFor("GET", "/variants")?.showsCost).toBe(true);
    expect(ruleFor("GET", "/orders/5")?.showsCost).toBeUndefined();
  });
});

describe("les adresses", () => {
  it("distingue deux routes de même adresse selon la méthode", () => {
    expect(roleCanCall("seller", "GET", "/orders/12")).toBe(true);
    expect(roleCanCall("seller", "DELETE", "/orders/12")).toBe(false);
  });

  it("tolère une barre finale", () => {
    expect(roleCanCall("seller", "POST", "/orders/12/invoice/")).toBe(true);
  });

  it("reste fermée par défaut : une route absente de la table est pour l'admin", () => {
    expect(ruleFor("GET", "/inconnue")).toBeUndefined();
    expect(roleCanCall("store_manager", "GET", "/inconnue")).toBe(false);
    expect(roleCanCall("admin", "GET", "/inconnue")).toBe(true);
  });

  it("ne confond pas une adresse plus longue avec une adresse de la table", () => {
    expect(roleCanCall("seller", "GET", "/orders/12/status")).toBe(false);
    expect(roleCanCall("seller", "POST", "/sales/extra")).toBe(false);
  });
});

// L'atelier (étape 5) : le technicien tient les pièces, le comptoir les lit.
describe("l'atelier", () => {
  it("les pièces et les réparations se lisent de tout le personnel", () => {
    for (const [method, path] of [["GET", "/repairs"], ["GET", "/repairs/3"], ["GET", "/parts"]] as const) {
      for (const role of ["technician", "seller", "order_manager", "store_manager"] as const) {
        expect(roleCanCall(role, method, path), `${role} ${path}`).toBe(true);
      }
    }
  });

  it("le stock d'une pièce est au technicien et au responsable magasin", () => {
    for (const [method, path] of [["POST", "/parts"], ["PATCH", "/parts/3"], ["POST", "/parts/3/arrivals"], ["GET", "/parts/3/movements"]] as const) {
      expect(roleCanCall("technician", method, path), path).toBe(true);
      expect(roleCanCall("store_manager", method, path), path).toBe(true);
      expect(roleCanCall("seller", method, path), path).toBe(false);
      expect(roleCanCall("order_manager", method, path), path).toBe(false);
    }
  });

  it("le prix d'achat n'est ouvert qu'au technicien sur les routes des pièces et des réparations", () => {
    expect(ruleFor("GET", "/parts")?.costFor).toEqual(["technician"]);
    expect(ruleFor("GET", "/repairs/3")?.costFor).toEqual(["technician"]);
    expect(ruleFor("GET", "/orders")?.costFor).toBeUndefined();
  });
});

// Relecture finale (étape 5) : Express route sans tenir compte de la casse, la table aussi. Sinon « /repairs/WARRANTY »
// tombait sur la règle `/repairs/:id` (ouverte au technicien) alors qu'Express exécutait la recherche de garantie.
describe("la casse et les segments littéraux", () => {
  // Le technicien crée une fiche (décision de Mehdi, 19/11) : il cherche donc la garantie de l'appareil, comme la vente.
  it("la recherche de garantie est ouverte à la vente et au technicien, quelle que soit la casse ou la barre finale", () => {
    for (const path of ["/repairs/warranty", "/repairs/WARRANTY", "/repairs/Warranty/", "/repairs/warranty/"]) {
      expect(roleCanCall("technician", "GET", path), path).toBe(true);
      expect(roleCanCall("seller", "GET", path), path).toBe(true);
      expect(roleCanCall("customer", "GET", path), path).toBe(false);
    }
  });

  it("créer une fiche est ouvert à l'atelier et au comptoir, pas à un client", () => {
    for (const role of ["technician", "seller", "store_manager", "admin"] as const) expect(roleCanCall(role, "POST", "/repairs"), role).toBe(true);
    expect(roleCanCall("customer", "POST", "/repairs")).toBe(false);
  });

  it(":id ne vaut qu'un numéro : un mot n'est pas une fiche", () => {
    expect(roleCanCall("technician", "GET", "/repairs/12")).toBe(true);
    expect(roleCanCall("technician", "GET", "/repairs/export")).toBe(false);
    expect(roleCanCall("technician", "GET", "/repairs/counts")).toBe(true);
    expect(roleCanCall("technician", "GET", "/REPAIRS/COUNTS")).toBe(true);
  });
});
