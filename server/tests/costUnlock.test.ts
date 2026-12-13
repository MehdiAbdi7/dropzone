import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/config/db.js";
import { partCategoryId, loginAs, resetDb } from "./helpers.js";

// Les prix d'achat protégés par le serveur (13/12). Seul le Gérant les reçoit d'office ; les autres tapent le code et
// l'API rend un laissez-passer, envoyé ensuite dans l'en-tête `X-Cost-Unlock`.
type Agent = Awaited<ReturnType<typeof loginAs>>["agent"];

describe("les prix d'achat sans le code", () => {
  let admin: Agent;
  let manager: Agent;
  let partId: number;

  beforeEach(async () => {
    await resetDb();
    ({ agent: admin } = await loginAs("admin"));
    ({ agent: manager } = await loginAs("store_manager", "magasin@test.dz"));
    await admin.put("/admin/cost-pin").send({ pin: "4821" }).expect(200);
    const created = await admin
      .post("/admin/parts")
      .send({ name: "Batterie 13", categoryId: await partCategoryId(), purchasePrice: 1500, salePrice: 3000, stock: 2 })
      .expect(201);
    partId = created.body.data.id;
  });

  const unlock = async (agent: Agent, pin = "4821") => {
    const response = await agent.post("/admin/cost-pin/verify").send({ pin }).expect(200);
    return response.body.data.unlock as string;
  };
  const firstPart = async (agent: Agent, token?: string) => {
    const call = agent.get("/admin/parts");
    const response = await (token ? call.set("X-Cost-Unlock", token) : call);
    return (response.body.data.parts ?? response.body.data)[0];
  };
  const price = async () => (await prisma.part.findUniqueOrThrow({ where: { id: partId } })).purchasePrice;

  it("ne sortent pas du serveur, et sortent avec le laissez-passer", async () => {
    expect((await firstPart(manager)).purchasePrice).toBeUndefined();
    expect((await firstPart(manager, await unlock(manager))).purchasePrice).toBe(1500);
    expect((await firstPart(admin)).purchasePrice).toBe(1500);
  });

  it("le laissez-passer d'un autre compte, un faux, ou celui d'un ancien code ne valent rien", async () => {
    const { agent: seller } = await loginAs("seller", "vente@test.dz");
    const token = await unlock(manager);
    expect((await firstPart(seller, token)).purchasePrice).toBeUndefined();
    expect((await firstPart(manager, "pas-un-jeton")).purchasePrice).toBeUndefined();
    await admin.put("/admin/cost-pin").send({ pin: "1234" }).expect(200);
    expect((await firstPart(manager, token)).purchasePrice).toBeUndefined();
  });

  it("sans aucun code réglé, personne d'autre que le Gérant ne les voit", async () => {
    await admin.delete("/admin/cost-pin").expect(200);
    expect((await firstPart(manager)).purchasePrice).toBeUndefined();
  });

  it("ne s'écrivent pas sans le laissez-passer, et le reste de la fiche s'enregistre sans les effacer", async () => {
    await manager.patch(`/admin/parts/${partId}`).send({ purchasePrice: 9 }).expect(403);
    await manager.patch(`/admin/parts/${partId}`).send({ salePrice: 3500 }).expect(200);
    expect(await price()).toBe(1500);
    const token = await unlock(manager);
    await manager.patch(`/admin/parts/${partId}`).set("X-Cost-Unlock", token).send({ purchasePrice: 1600 }).expect(200);
    expect(await price()).toBe(1600);
  });

  it("l'historique n'envoie jamais les dépenses, même avec le code", async () => {
    const token = await unlock(manager);
    const response = await manager.get("/admin/history?from=2026-12-13&to=2026-12-13").set("X-Cost-Unlock", token).expect(200);
    expect(response.body.data.totals.expenses).toBeUndefined();
    expect(response.body.data.totals.profit).toBeDefined();
  });
});
