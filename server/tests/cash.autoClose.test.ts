import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../src/config/db.js";
import { ensureCashDay } from "../src/modules/cash/cash.service.js";
import { loginAs, resetDb } from "./helpers.js";

// La caisse oubliée se ferme toute seule 30 minutes après la fin des horaires (09/12), sans montant compté : on compte
// après. L'ouverture et la fermeture à la main restent libres.
const at = (algiers: string) => new Date(`${algiers}+01:00`);
const setNow = (algiers: string) => vi.setSystemTime(at(algiers));
// Les horaires du magasin pendant les tests : 09:00 à 20:00 (resetDb).

beforeEach(async () => {
  await resetDb();
  vi.useFakeTimers({ toFake: ["Date"] });
  setNow("2026-11-14T10:00");
});

afterEach(() => {
  vi.useRealTimers();
});

async function openedCash() {
  const session = await loginAs("store_manager");
  await session.agent.post("/admin/cash/open").send({ openingFloat: 10_000 }).expect(201);
  return session;
}
const today = async (agent: Awaited<ReturnType<typeof loginAs>>["agent"]) => (await agent.get("/admin/cash/today").expect(200)).body.data;

describe("fermeture automatique de la caisse", () => {
  it("reste ouverte jusqu'à 30 minutes après la fin des horaires, puis se ferme sans comptage", async () => {
    const { agent } = await openedCash();
    setNow("2026-11-14T20:29");
    expect((await today(agent)).day.closedAt).toBeNull();

    setNow("2026-11-14T20:31");
    const data = await today(agent);
    expect(data.day).toMatchObject({ closedAt: at("2026-11-14T20:30").toISOString(), countedCash: null });
  });

  it("suit les horaires propres à ce jour quand il y en a", async () => {
    const { agent } = await openedCash();
    const { agent: boss } = await loginAs("admin", "patron@test.dz");
    await boss.put("/admin/store/day-hours").send({ date: "2026-11-14", openingTime: "16:00", closingTime: "22:00" }).expect(200);
    setNow("2026-11-14T21:00");
    expect((await today(agent)).day.closedAt).toBeNull();
    setNow("2026-11-14T22:31");
    expect((await today(agent)).day.closedAt).toBe(at("2026-11-14T22:30").toISOString());
  });

  it("repousser la fin de la journée après coup ne rouvre rien : seul « Rouvrir » (admin, noté) le fait", async () => {
    const { agent } = await openedCash();
    const { agent: boss } = await loginAs("admin", "patron@test.dz");
    setNow("2026-11-14T21:00");
    await today(agent);
    await boss.put("/admin/store/day-hours").send({ date: "2026-11-14", openingTime: "09:00", closingTime: "23:00" }).expect(200);
    expect((await today(agent)).day.closedAt).toBe(at("2026-11-14T20:30").toISOString());
  });

  it("ne referme pas une caisse rouverte ou ouverte après les horaires", async () => {
    const { agent } = await loginAs("admin");
    await agent.post("/admin/cash/open").send({ openingFloat: 10_000 }).expect(201);
    setNow("2026-11-14T21:00");
    await today(agent);
    await agent.post("/admin/cash/reopen").expect(200);
    setNow("2026-11-14T23:00");
    expect((await today(agent)).day.closedAt).toBeNull();

    // Le lendemain, la veille restée ouverte est fermée à minuit.
    setNow("2026-11-15T09:00");
    await today(agent);
    const [yesterday] = await prisma.cashDay.findMany();
    expect(yesterday.closedAt).toEqual(at("2026-11-15T00:00"));
  });

  it("accepte une vente après la fermeture automatique : la caisse du jour n'est plus une condition (copie en ligne)", async () => {
    await openedCash();
    setNow("2026-11-14T21:00");
    await expect(prisma.$transaction((tx) => ensureCashDay(tx, new Date()))).resolves.toBeDefined();
    await expect(prisma.$transaction((tx) => ensureCashDay(tx, at("2026-11-14T19:00")))).resolves.toBeDefined();
  });

  it("crée la journée du jour toute seule, avec un fond de caisse à 0, une seule fois", async () => {
    await resetDb();
    await Promise.all([1, 2].map(() => prisma.$transaction((tx) => ensureCashDay(tx, new Date()))));
    const days = await prisma.cashDay.findMany();
    expect(days).toHaveLength(1);
    expect(days[0]?.openingFloat).toBe(0);
  });
});

describe("compter après la fermeture automatique", () => {
  it("le jour même : le comptage donne l'écart, une seule fois", async () => {
    const { agent } = await openedCash();
    setNow("2026-11-14T21:00");
    await today(agent);
    const response = await agent.post("/admin/cash/close").send({ countedCash: 9_000 }).expect(200);
    expect(response.body.data.summary).toMatchObject({ countedCash: 9_000, gap: -1_000 });
    expect(response.body.data.day.closedAt).toBe(at("2026-11-14T20:30").toISOString());
    await agent.post("/admin/cash/close").send({ countedCash: 10_000 }).expect(409);
  });

  it("le lendemain : la veille est signalée « à compter » et se compte avec sa date", async () => {
    const { agent } = await openedCash();
    setNow("2026-11-15T09:00");
    expect((await today(agent)).toCount).toEqual([{ date: "2026-11-14", expectedCash: 10_000 }]);
    await agent.post("/admin/cash/close").send({ countedCash: 10_000, date: "2026-11-14" }).expect(200);
    expect((await today(agent)).toCount).toEqual([]);
    const [yesterday] = await prisma.cashDay.findMany();
    expect(yesterday.countedCash).toBe(10_000);
  });
});

describe("horaires d'un jour précis", () => {
  it("sont donnés avec les horaires habituels et peuvent être retirés", async () => {
    const { agent } = await loginAs("admin");
    await agent.put("/admin/store/day-hours").send({ date: "2026-11-14", openingTime: "16:00", closingTime: "22:00" }).expect(200);
    let hours = (await agent.get("/store/hours").expect(200)).body.data;
    expect(hours).toMatchObject({ openingTime: "09:00", days: [{ date: "2026-11-14", openingTime: "16:00", closingTime: "22:00" }] });

    await agent.delete("/admin/store/day-hours?date=2026-11-14").expect(200);
    hours = (await agent.get("/store/hours").expect(200)).body.data;
    expect(hours.days).toEqual([]);
  });

  it("refusent une fermeture avant l'ouverture", async () => {
    const { agent } = await loginAs("admin");
    await agent.put("/admin/store/day-hours").send({ date: "2026-11-14", openingTime: "22:00", closingTime: "16:00" }).expect(400);
  });
});
