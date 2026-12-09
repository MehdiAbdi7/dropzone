import { pbkdf2Sync } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/config/db.js";
import { hashPin } from "../src/modules/costPin/costPin.service.js";
import { loginAs, resetDb } from "./helpers.js";

// L'empreinte du code que le téléphone garde pour le vérifier hors ligne (10/12). Elle va au comptoir et à l'admin, jamais
// au technicien (il ne voit pas les prix d'achat des appareils), et le code lui-même n'est jamais envoyé.
type Agent = Awaited<ReturnType<typeof loginAs>>["agent"];
const status = async (agent: Agent) => (await agent.get("/admin/cost-pin").expect(200)).body.data;

// Ce que le téléphone recalcule : « tours:sel:empreinte ».
function matches(pin: string, fingerprint: string) {
  const [rounds, salt, hash] = fingerprint.split(":");
  return pbkdf2Sync(pin, Buffer.from(salt, "hex"), Number(rounds), 32, "sha256").toString("hex") === hash;
}

describe("l'empreinte du code des prix d'achat", () => {
  let admin: Agent;

  beforeEach(async () => {
    await resetDb();
    ({ agent: admin } = await loginAs("admin"));
  });

  it("est donnée au comptoir et à l'admin, pas au technicien", async () => {
    await admin.put("/admin/cost-pin").send({ pin: "4821" }).expect(200);
    for (const role of ["seller", "order_manager"] as const) {
      const { agent } = await loginAs(role, `${role}@exemple.dz`);
      const { fingerprint } = await status(agent);
      expect(matches("4821", fingerprint), role).toBe(true);
      expect(matches("4822", fingerprint), role).toBe(false);
    }
    expect(matches("4821", (await status(admin)).fingerprint)).toBe(true);
    const technician = await loginAs("technician", "tech@exemple.dz");
    expect(await status(technician.agent)).toEqual({ configured: true });
  });

  it("disparaît quand le code est retiré, et suit un nouveau code", async () => {
    await admin.put("/admin/cost-pin").send({ pin: "4821" }).expect(200);
    await admin.put("/admin/cost-pin").send({ pin: "7003" }).expect(200);
    expect(matches("7003", (await status(admin)).fingerprint)).toBe(true);
    await admin.delete("/admin/cost-pin").expect(200);
    expect(await status(admin)).toEqual({ configured: false });
  });

  it("pour un code réglé avant, se crée au premier code juste tapé en ligne", async () => {
    await prisma.storeSettings.update({ where: { id: 1 }, data: { costPinHash: hashPin("4821") } });
    expect(await status(admin)).toEqual({ configured: true });
    await admin.post("/admin/cost-pin/verify").send({ pin: "1111" }).expect(401);
    expect(await status(admin)).toEqual({ configured: true });
    await admin.post("/admin/cost-pin/verify").send({ pin: "4821" }).expect(200);
    expect(matches("4821", (await status(admin)).fingerprint)).toBe(true);
  });
});
