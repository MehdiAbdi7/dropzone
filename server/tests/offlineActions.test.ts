import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../src/config/db.js";
import { createCatalog, loginAs, resetDb } from "./helpers.js";
import { addLine, makePart, makeRepair, stockOf, type Agent } from "./repairHelpers.js";

// Les étapes faites sans réseau (10/12) : le téléphone note chaque geste avec son heure et le renvoie au retour du
// réseau, par la route habituelle, avec un bloc `offlineAction`. Le serveur ne l'applique qu'UNE fois et le date du
// moment où il a été fait.
const at = (algiers: string) => new Date(`${algiers}+01:00`);
const action = (time = "2026-12-09T14:12") => ({ id: randomUUID(), at: `${time}:00+01:00` });
let agent: Agent;

beforeEach(async () => {
  await resetDb();
  await createCatalog();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(at("2026-12-09T15:00"));
  agent = (await loginAs("admin", "etapes@test.dz")).agent;
});

afterEach(() => {
  vi.useRealTimers();
});

describe("une étape de réparation faite hors ligne", () => {
  it("s'applique une seule fois et garde l'heure du geste", async () => {
    const repair = await makeRepair(agent);
    const block = action();
    const send = () => agent.post(`/admin/repairs/${repair.id}/status`).send({ status: "quote", offlineAction: block });

    expect((await send()).body.data.status).toBe("quote");
    const again = await send();
    expect(again.status).toBe(200);
    expect(again.body.data).toEqual({ replayed: true });

    const events = await prisma.repairEvent.findMany({ where: { repairId: repair.id, status: "quote" } });
    expect(events).toHaveLength(1);
    expect(events[0].createdAt.toISOString()).toBe(at("2026-12-09T14:12").toISOString());
  });

  it("une pièce ajoutée hors ligne ne sort pas deux fois au renvoi", async () => {
    const repair = await makeRepair(agent);
    const part = await makePart();
    const block = action();
    const send = () => agent.post(`/admin/repairs/${repair.id}/parts`).send({ partId: part.id, quantity: 1, offlineAction: block });
    await send().expect(200);
    await send().expect(200);
    const lines = await prisma.repairPart.findMany({ where: { repairId: repair.id } });
    expect(lines.map((line) => line.quantity)).toEqual([1]);
    expect(await stockOf(part.id)).toBe(5);
  });

  it("un geste refusé n'est pas retenu : renvoyé après correction, il passe", async () => {
    const repair = await makeRepair(agent, { laborPrice: undefined });
    const block = action();
    const send = () => agent.post(`/admin/repairs/${repair.id}/status`).send({ status: "quote", offlineAction: block });
    await send().expect(400);
    await addLine(agent, repair.id, (await makePart()).id);
    expect((await send().expect(200)).body.data.status).toBe("quote");
  });
});

describe("la caisse hors ligne", () => {
  it("s'ouvre à l'heure du geste, et une caisse déjà ouverte par un autre n'est pas une erreur", async () => {
    await agent.post("/admin/cash/open").send({ openingFloat: 5_000, offlineAction: action("2026-12-09T09:00") }).expect(201);
    const day = await prisma.cashDay.findFirstOrThrow();
    expect(day.openedAt.toISOString()).toBe(at("2026-12-09T09:00").toISOString());

    await agent.post("/admin/cash/open").send({ openingFloat: 7_000, offlineAction: action("2026-12-09T09:30") }).expect(201);
    expect((await prisma.cashDay.findFirstOrThrow()).openingFloat).toBe(5_000);
  });

  it("refuse un bloc mal formé ou vieux de plus de 14 jours", async () => {
    await agent.post("/admin/cash/open").send({ openingFloat: 0, offlineAction: { id: "x", at: "hier" } }).expect(400);
    await agent.post("/admin/cash/open").send({ openingFloat: 0, offlineAction: action("2026-11-01T09:00") }).expect(400);
  });
});
