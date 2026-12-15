import request from "supertest";
import { beforeAll, describe, expect, it, vi } from "vitest";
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
  for (const role of ["customer", "technician", "seller", "order_manager", "store_manager", "admin"] as const) {
    agents[role] = (await loginAs(role, `${role}@matrix.dz`)).agent;
  }
});

const call = (agent: Agent, method: string, path: string) => {
  const url = `/admin${path.replace(/:[^/]+/g, "1")}`;
  const verb = method.toLowerCase() as "get" | "post" | "put" | "patch" | "delete";
  return agent[verb](url).send({});
};

describe("matrice des droits du back-office", () => {
  it.each(ACCESS_RULES.map((rule) => [rule.method, rule.path, rule.roles.join(", ")] as const))(
    "%s %s (%s)",
    async (method, path) => {
      const rule = ACCESS_RULES.find((candidate) => candidate.method === method && candidate.path === path)!;
      for (const role of ["customer", "technician", "seller", "order_manager", "store_manager", "admin"] as const) {
        const status = (await call(agents[role], method, path)).status;
        if (ruleAllows(rule, role)) {
          expect([401, 403], `${role} devrait passer`).not.toContain(status);
        } else {
          expect(status, `${role} devrait être refusé`).toBe(403);
        }
      }
    },
  );

  // Le Gérant seul : comptes, code, Réglages, Dépenses et les grandes suppressions.
  it.each([
    ["GET", "/accounts"],
    ["POST", "/accounts"],
    ["PATCH", "/accounts/1"],
    ["POST", "/accounts/1/password"],
    ["PUT", "/cost-pin"],
    ["DELETE", "/cost-pin"],
    ["PUT", "/invoice-settings"],
    ["PUT", "/store/hours"],
    ["PUT", "/store/day-hours"],
    ["PUT", "/store/online-orders"],
    ["GET", "/store/reservation"],
    ["PUT", "/store/reservation"],
    ["GET", "/expenses"],
    ["POST", "/expenses"],
    ["PATCH", "/expenses/1"],
    ["POST", "/expenses/1/void"],
    ["GET", "/expense-categories"],
    ["POST", "/expense-categories"],
    ["POST", "/expenses/charges/tick"],
    ["DELETE", "/orders/1"],
    ["DELETE", "/products/1"],
    ["DELETE", "/brands/1"],
    ["DELETE", "/series/1"],
    ["DELETE", "/models/1"],
    ["DELETE", "/categories/1"],
    ["DELETE", "/repairs/1"],
  ])("%s %s est réservée au Gérant", async (method, path) => {
    for (const role of ["technician", "seller", "order_manager", "store_manager"] as const) {
      expect((await call(agents[role], method, path)).status, role).toBe(403);
    }
  });

  // Le travail du responsable magasin, fermé aux autres employés.
  it.each([
    ["GET", "/stats"],
    ["GET", "/stats/overview"],
    ["GET", "/history"],
    ["GET", "/variants/1/arrivals"],
    ["PATCH", "/products/1"],
    ["PATCH", "/orders/1"],
    ["POST", "/cash/reopen"],
    ["POST", "/parts/1/corrections"],
    ["DELETE", "/parts/1"],
  ])("%s %s est au responsable magasin, pas aux autres employés", async (method, path) => {
    for (const role of ["technician", "seller", "order_manager"] as const) {
      expect((await call(agents[role], method, path)).status, role).toBe(403);
    }
    expect([401, 403]).not.toContain((await call(agents.store_manager, method, path)).status);
  });

  // Les reprises : le technicien et le responsable magasin (14/12).
  it.each([
    ["PATCH", "/trade-ins/1"],
    ["POST", "/trade-ins/1/dismantle"],
    ["POST", "/trade-ins/1/parts"],
    ["POST", "/trade-ins/1/publish"],
  ])("%s %s est au technicien et au responsable magasin", async (method, path) => {
    for (const role of ["seller", "order_manager"] as const) {
      expect((await call(agents[role], method, path)).status, role).toBe(403);
    }
    for (const role of ["technician", "store_manager"] as const) {
      expect([401, 403], role).not.toContain((await call(agents[role], method, path)).status);
    }
  });

  // Le responsable des commandes saisit une livraison ou une réservation au comptoir (15/12), sans rien encaisser.
  it("POST /orders est aussi au responsable des commandes, pas au technicien", async () => {
    expect([401, 403]).not.toContain((await call(agents.order_manager, "POST", "/orders")).status);
    expect((await call(agents.technician, "POST", "/orders")).status).toBe(403);
  });

  it.each([
    ["POST", "/sales"],
    ["POST", "/exchanges"],
    ["POST", "/cash/open"],
    ["POST", "/repairs"],
    ["POST", "/repairs/1/replace"],
  ])("%s %s n'est plus au responsable des commandes", async (method, path) => {
    expect((await call(agents.order_manager, method, path)).status).toBe(403);
  });

  it("la session du responsable magasin se prolonge après un jour, pas celle d'un vendeur", async () => {
    const cookie = async (role: Role) => (await agents[role].get("/admin/choices")).headers["set-cookie"];
    expect(await cookie("store_manager")).toBeUndefined();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + 2 * 24 * 60 * 60 * 1000);
    try {
      expect(String(await cookie("store_manager"))).toContain("Max-Age=604800");
      expect(await cookie("seller")).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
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

  it.each([...READS.filter((path) => path !== "/trade-ins"), "/variants"])("le technicien lit %s sans aucun coût", async (path) => {
    expect(await read("technician", path)).not.toMatch(COSTS);
  });

  // Il démonte les reprises : il voit ce que les pièces posées ont coûté (14/12), jamais un bénéfice.
  it("le technicien voit sur les reprises la remise en état, pas de bénéfice", async () => {
    const body = await read("technician", "/trade-ins");
    expect(body).toMatch(/"repairCost":/);
    expect(body).not.toMatch(/"(profit|margin)":/);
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
