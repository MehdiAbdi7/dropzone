import { beforeEach, describe, expect, it } from "vitest";
import { loginAs, resetDb } from "./helpers.js";

// Le technicien n'agit que sur l'atelier et les reprises : ni vente, ni caisse, ni modification des commandes ou des
// produits, ni historique, ni comptes. Depuis le 16/12 il n'a que sa page : réparations, pièces, reprises. Fermé par défaut, essayé sur l'application réelle.
beforeEach(resetDb);

const FORBIDDEN: [string, string][] = [
  ["GET", "/cash/today"],
  ["POST", "/cash/open"],
  ["POST", "/sales"],
  ["POST", "/exchanges"],
  ["GET", "/invoice-settings"],
  ["PUT", "/store/hours"],
  ["PATCH", "/orders/1/status"],
  ["GET", "/history"],
  ["GET", "/stats"],
  ["GET", "/customers"],
  ["GET", "/accounts"],
  ["PATCH", "/products/1"],
  ["GET", "/brands/1"],
  ["GET", "/variants"],
  ["GET", "/orders"],
  ["GET", "/deliveries/summary"],
  ["GET", "/products"],
  ["POST", "/parts"],
];

describe("le technicien", () => {
  it.each(FORBIDDEN)("%s %s : 403", async (method, path) => {
    const { agent } = await loginAs("technician", "tech@test.dz");
    const verb = method.toLowerCase() as "get" | "post" | "put" | "patch";
    expect((await agent[verb](`/admin${path}`).send({})).status).toBe(403);
  });

  it.each(["/trade-ins", "/parts", "/repairs"])("GET %s : consultable", async (path) => {
    const { agent } = await loginAs("technician", "tech5@test.dz");
    expect((await agent.get(`/admin${path}`)).status).toBe(200);
  });

  it("peut se connecter au back-office et lire son compte", async () => {
    const { agent } = await loginAs("technician", "tech2@test.dz");
    const me = await agent.get("/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.data.role).toBe("technician");
  });
});

// Relecture finale : « /repairs/WARRANTY » (majuscules) tombait sur la règle `/repairs/:id` ouverte au technicien alors
// qu'Express exécutait la recherche de garantie, donc les ventes.
describe("la casse d'une adresse ne contourne pas les droits", () => {
  it("un mot qui n'est pas une fiche ne tombe jamais sur la règle des fiches, quelle que soit la casse", async () => {
    const { agent } = await loginAs("technician", "tech3@test.dz");
    for (const path of ["/admin/repairs/EXPORT", "/admin/repairs/Export/", "/admin/repairs/export"]) {
      expect((await agent.get(path)).status, path).toBe(403);
    }
  });

  it("le technicien cherche la garantie (il crée des fiches), quelle que soit la casse", async () => {
    const { agent } = await loginAs("technician", "tech4@test.dz");
    for (const path of ["/admin/repairs/warranty", "/admin/repairs/WARRANTY", "/admin/repairs/Warranty/"]) {
      expect((await agent.get(path).query({ phone: "0550123456" })).status, path).toBe(200);
    }
  });

  it("le vendeur garde la recherche de garantie, quelle que soit la casse", async () => {
    const { agent } = await loginAs("seller", "seller3@test.dz");
    for (const path of ["/admin/repairs/warranty", "/admin/repairs/WARRANTY"]) {
      expect((await agent.get(path).query({ phone: "0550123456" })).status, path).toBe(200);
    }
  });
});
