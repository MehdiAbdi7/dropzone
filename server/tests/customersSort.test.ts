import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/config/db.js";
import { createCatalog, loginAs, previewThenOrder, resetDb } from "./helpers.js";

// Le tri de la liste des clients (13/12) : récents (défaut), anciens, nom de A à Z, plus de commandes.
beforeEach(resetDb);

async function client(email: string, lastName: string, createdAt: string) {
  const made = await loginAs("customer", email);
  await prisma.user.update({ where: { id: made.user.id }, data: { lastName, firstName: "Client", createdAt: new Date(createdAt) } });
  return made;
}

describe("GET /admin/customers?sort=", () => {
  async function setup() {
    await createCatalog();
    const zed = await client("zed@test.dz", "Zed", "2026-12-01T10:00:00Z");
    const amar = await client("amar@test.dz", "Amar", "2026-12-03T10:00:00Z");
    const bilal = await client("bilal@test.dz", "Bilal", "2026-12-02T10:00:00Z");
    // Zed passe deux commandes, Bilal une, Amar aucune.
    for (const agent of [zed.agent, zed.agent, bilal.agent]) {
      expect((await previewThenOrder([{ reference: "IP-NEW-256", quantity: 1 }], { fulfillment: "delivery" }, agent)).status).toBe(201);
    }
    const { agent: admin } = await loginAs("admin", "admin-tri@test.dz");
    const names = async (sort?: string) =>
      (await admin.get("/admin/customers").query(sort ? { sort } : {})).body.data.map((user: { lastName: string }) => user.lastName);
    return { admin, names };
  }

  it("trie par défaut du plus récent au plus ancien", async () => {
    const { names } = await setup();
    expect(await names()).toEqual(["Amar", "Bilal", "Zed"]);
    expect(await names("recent")).toEqual(["Amar", "Bilal", "Zed"]);
    expect(await names("oldest")).toEqual(["Zed", "Bilal", "Amar"]);
  });

  it("trie par nom de A à Z", async () => {
    const { names } = await setup();
    expect(await names("name")).toEqual(["Amar", "Bilal", "Zed"]);
  });

  it("trie par nombre de commandes, le plus grand d'abord", async () => {
    const { names } = await setup();
    expect(await names("orders")).toEqual(["Zed", "Bilal", "Amar"]);
  });

  it("refuse un tri inconnu", async () => {
    const { admin } = await setup();
    expect((await admin.get("/admin/customers").query({ sort: "hasard" })).status).toBe(400);
  });
});
