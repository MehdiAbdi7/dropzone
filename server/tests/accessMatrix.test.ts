import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import app, { adminRouter } from "../src/app.js";
import { ACCESS_RULES, ruleAllows } from "../src/middlewares/access.js";
import { prisma } from "../src/config/db.js";
import type { Role } from "../src/generated/prisma/client.js";
import { createCatalog, loginAs, resetDb } from "./helpers.js";

// Lot 7 : la matrice des droits, essayée sur l'application réelle. Pour chaque règle de la table, un rôle
// plus bas reçoit 403, un rôle égal ou plus haut passe la porte (la réponse peut être 400 ou 404 : seul
// le refus d'accès compte ici).
type Agent = Awaited<ReturnType<typeof loginAs>>["agent"];
const agents = {} as Record<Role, Agent>;

beforeAll(async () => {
  await resetDb();
  for (const role of ["customer", "technician", "seller", "order_manager", "admin"] as const) {
    agents[role] = (await loginAs(role, `${role}@matrix.dz`)).agent;
  }
});

const call = (agent: Agent, method: string, path: string) => {
  const url = `/admin${path.replace(/:[^/]+/g, "1")}`;
  const verb = method.toLowerCase() as "get" | "post" | "put" | "patch" | "delete";
  return agent[verb](url).send({});
};

describe("matrice des droits du back-office", () => {
  it.each(ACCESS_RULES.map((rule) => [rule.method, rule.path, rule.min ?? `rôles ${rule.roles?.join(", ")}`] as const))(
    "%s %s (%s)",
    async (method, path) => {
      const rule = ACCESS_RULES.find((candidate) => candidate.method === method && candidate.path === path)!;
      for (const role of ["customer", "technician", "seller", "order_manager", "admin"] as const) {
        const status = (await call(agents[role], method, path)).status;
        if (ruleAllows(rule, role)) {
          expect([401, 403], `${role} devrait passer`).not.toContain(status);
        } else {
          expect(status, `${role} devrait être refusé`).toBe(403);
        }
      }
    },
  );

  it.each([
    ["GET", "/history"],
    ["GET", "/stats"],
    ["GET", "/stats/overview"],
    ["GET", "/variants/1/arrivals"],
    ["PATCH", "/products/1"],
    ["PATCH", "/orders/1"],
    ["DELETE", "/orders/1"],
    ["POST", "/cash/reopen"],
    ["PATCH", "/trade-ins/1"],
    ["GET", "/accounts"],
    // L'atelier (étape 5) : fermées par défaut.
    ["POST", "/parts/1/corrections"],
    ["DELETE", "/repairs/1"],
    // Les dépenses du patron (06/12) : tout est pour l'admin.
    ["GET", "/expenses"],
    ["POST", "/expenses"],
    ["PATCH", "/expenses/1"],
    ["POST", "/expenses/1/void"],
    ["GET", "/expense-categories"],
    ["POST", "/expense-categories"],
    ["POST", "/expenses/charges/tick"],
  ])("%s %s est réservée à l'admin", async (method, path) => {
    expect((await call(agents.seller, method, path)).status).toBe(403);
    expect((await call(agents.order_manager, method, path)).status).toBe(403);
    expect((await call(agents.technician, method, path)).status).toBe(403);
  });

  it("un anonyme reçoit 401 partout", async () => {
    for (const rule of ACCESS_RULES) {
      const url = `/admin${rule.path.replace(/:[^/]+/g, "1")}`;
      const verb = rule.method.toLowerCase() as "get" | "post" | "put" | "patch" | "delete";
      expect((await request(app)[verb](url).send({})).status, `${rule.method} ${rule.path}`).toBe(401);
    }
  });
});

// La consultation (04/12) : ouvrir une lecture à un rôle de plus ne doit jamais lui montrer un coût.
describe("aucun coût dans les pages en consultation", () => {
  const ids = { product: 0, exchange: 0 };
  const COSTS = /"(unitCost|purchasePrice|partsCost|repairCost|profit|margin)":/;

  beforeAll(async () => {
    const catalog = await createCatalog();
    ids.product = catalog.phone.id;
    await prisma.productVariant.update({ where: { reference: "IP-NEW-256" }, data: { purchasePrice: 200_000 } });
    await agents.admin.post("/admin/cash/open").send({ openingFloat: 10_000 }).expect(201);
    const exchanged = await agents.admin
      .post("/admin/exchanges")
      .send({
        fullName: "Amine Test",
        phone: "0555 12 34 56",
        method: "cash",
        lines: [{ reference: "IP-NEW-256", quantity: 1 }],
        tradeIns: [{
          deviceModelId: catalog.iphone.id,
          color: "Titane naturel",
          price: 150_000,
          options: { Stockage: "256 Go" },
          grade: 8,
          batteryHealth: 88,
          replacedParts: [],
          compatibleParts: [],
          defects: [],
          limitations: [],
          withBox: false,
          details: "",
          warrantyMonths: 3,
          origin: "Europe",
        }],
      })
      .expect(201);
    ids.exchange = exchanged.body.data.id;
  });

  const read = async (role: Role, path: string) => {
    const url = `/admin${path.replace(":product", String(ids.product)).replace(":exchange", String(ids.exchange))}`;
    return JSON.stringify((await agents[role].get(url).expect(200)).body);
  };

  it.each(["/variants", "/orders/:exchange", "/products/:product", "/trade-ins"])("l'admin, lui, voit un coût dans %s", async (path) => {
    expect(await read("admin", path)).toMatch(COSTS);
  });

  const READS = ["/orders", "/orders/:exchange", "/products", "/products/:product", "/trade-ins"];

  it.each([...READS, "/variants"])("le technicien lit %s sans aucun coût", async (path) => {
    expect(await read("technician", path)).not.toMatch(COSTS);
  });

  it.each(READS)("le vendeur lit %s sans aucun coût", async (path) => {
    expect(await read("seller", path)).not.toMatch(COSTS);
  });
});

// La table ne ment pas : chaque règle désigne une route qui existe vraiment (une faute de frappe dans
// l'adresse laisserait la vraie route fermée sans que personne le voie).
type Layer = { route?: { path: string; methods: Record<string, boolean> }; handle?: { stack?: Layer[] } };
function listRoutes(stack: Layer[]): string[] {
  return stack.flatMap((layer) => {
    if (layer.route) {
      return Object.keys(layer.route.methods).map((method) => `${method.toUpperCase()} ${layer.route!.path}`);
    }
    return layer.handle?.stack ? listRoutes(layer.handle.stack) : [];
  });
}

describe("la table et les routes enregistrées", () => {
  const registered = listRoutes((adminRouter as unknown as { stack: Layer[] }).stack);

  it("trouve les routes du back-office", () => {
    expect(registered.length).toBeGreaterThan(50);
  });

  it.each(ACCESS_RULES.map((rule) => `${rule.method} ${rule.path}`))("la règle « %s » désigne une vraie route", (key) => {
    expect(registered).toContain(key);
  });
});
