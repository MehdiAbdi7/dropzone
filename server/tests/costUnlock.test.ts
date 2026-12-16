import { beforeEach, describe, expect, it } from "vitest";
import { partCategoryId, loginAs, resetDb } from "./helpers.js";

// Les prix d'achat (16/12) : seul le Gérant les reçoit et les saisit. Le code ne les ouvre plus à personne.
type Agent = Awaited<ReturnType<typeof loginAs>>["agent"];

describe("les prix d'achat hors du compte du Gérant", () => {
  let admin: Agent;

  beforeEach(async () => {
    await resetDb();
    ({ agent: admin } = await loginAs("admin"));
    await admin
      .post("/admin/parts")
      .send({ name: "Batterie 13", categoryId: await partCategoryId(), purchasePrice: 1500, salePrice: 3000, stock: 2 })
      .expect(201);
  });

  const firstPart = async (agent: Agent) => {
    const response = await agent.get("/admin/parts").expect(200);
    return (response.body.data.parts ?? response.body.data)[0];
  };

  it("ne sortent du serveur que pour le Gérant", async () => {
    expect((await firstPart(admin)).purchasePrice).toBe(1500);
    for (const role of ["seller", "order_manager", "store_manager", "technician"] as const) {
      const { agent } = await loginAs(role, `${role}@test.dz`);
      expect((await firstPart(agent)).purchasePrice, role).toBeUndefined();
      expect((await firstPart(agent)).salePrice, role).toBe(3000);
    }
  });

  it("un coût saisi par un autre compte est refusé", async () => {
    const { agent } = await loginAs("store_manager", "magasin@test.dz");
    await agent.post("/admin/sales").send({ purchasePrice: 9 }).expect(403);
  });
});
