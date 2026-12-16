import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/config/db.js";
import { loginAs, partCategoryId, resetDb } from "./helpers.js";

// Les pièces rangées par téléphone (03/12) : une pièce, un seul stock, liée à un ou plusieurs modèles.
let categoryId = 0;
let first = 0;
let second = 0;

const model = async (name: string) =>
  (await prisma.deviceModel.create({ data: { brand: "Apple", name, slug: name.toLowerCase().replaceAll(" ", "-"), kind: "phone" }, select: { id: true } })).id;

beforeEach(async () => {
  await resetDb();
  categoryId = await partCategoryId();
  first = await model("iPhone 13");
  second = await model("iPhone 13 Pro");
});

const admin = async () => (await loginAs("admin", `admin${Math.random()}@test.dz`)).agent;
type Agent = Awaited<ReturnType<typeof admin>>;

const body = (over: Record<string, unknown> = {}) => ({ name: "Batterie 13", categoryId, purchasePrice: 3_500, salePrice: 6_000, ...over });
const list = async (agent: Agent) => (await agent.get("/admin/parts").expect(200)).body.data as { id: number; stock: number; modelIds: number[] }[];

describe("les appareils compatibles d'une pièce", () => {
  it("crée une pièce pour deux modèles et la renvoie avec leurs numéros", async () => {
    const agent = await admin();
    const response = await agent.post("/admin/parts").send(body({ modelIds: [second, first] })).expect(201);
    expect(response.body.data.modelIds).toEqual([first, second]);
    expect((await list(agent))[0]!.modelIds).toEqual([first, second]);
  });

  it("garde les liens sans modelIds, les retire avec une liste vide", async () => {
    const agent = await admin();
    const { id } = (await agent.post("/admin/parts").send(body({ modelIds: [first, second] })).expect(201)).body.data;
    expect((await agent.patch(`/admin/parts/${id}`).send({ salePrice: 7_000 }).expect(200)).body.data.modelIds).toEqual([first, second]);
    expect((await agent.patch(`/admin/parts/${id}`).send({ modelIds: [second] }).expect(200)).body.data.modelIds).toEqual([second]);
    expect((await agent.patch(`/admin/parts/${id}`).send({ modelIds: [] }).expect(200)).body.data.modelIds).toEqual([]);
  });

  it("refuse un modèle inconnu : 400, aucune pièce créée, les liens inchangés", async () => {
    const agent = await admin();
    const response = await agent.post("/admin/parts").send(body({ modelIds: [first, 999_999] }));
    expect(response.status).toBe(400);
    expect(response.body.error.message).toBe("Ce modèle n'existe pas");
    expect(await list(agent)).toEqual([]);

    const { id } = (await agent.post("/admin/parts").send(body({ stock: 1, modelIds: [first] })).expect(201)).body.data;
    expect((await agent.patch(`/admin/parts/${id}`).send({ modelIds: [999_999] })).status).toBe(400);
    expect((await list(agent))[0]!.modelIds).toEqual([first]);
  });

  it("supprimer un modèle garde la pièce, sans lui", async () => {
    const agent = await admin();
    await agent.post("/admin/parts").send(body({ modelIds: [first] })).expect(201);
    await agent.delete(`/admin/models/${first}`).expect(204);
    expect(await list(agent)).toMatchObject([{ modelIds: [] }]);
  });

  it("un arrivage change l'unique stock, vu par les deux modèles", async () => {
    const agent = await admin();
    const { id } = (await agent.post("/admin/parts").send(body({ modelIds: [first, second] })).expect(201)).body.data;
    const arrival = await agent.post(`/admin/parts/${id}/arrivals`).send({ quantity: 3, unitCost: 3_500 }).expect(200);
    expect(arrival.body.data).toMatchObject({ stock: 3, modelIds: [first, second] });
  });
});

describe("GET /admin/part-devices", () => {
  // Une marque avec une série de deux modèles (placés à l'envers de leur création), une série vide et une marque vide.
  async function catalog() {
    const category = await prisma.category.create({ data: { name: "Smartphones", slug: "smartphones", kind: "phone" } });
    const brand = (name: string, position: number) => prisma.brand.create({ data: { categoryId: category.id, name, slug: name.toLowerCase(), position } });
    const iphone = await brand("iPhone", 0);
    await brand("Samsung", 1);
    const series = await prisma.series.create({ data: { brandId: iphone.id, name: "iPhone 13", slug: "iphone-13" } });
    await prisma.series.create({ data: { brandId: iphone.id, name: "iPhone 14", slug: "iphone-14" } });
    await prisma.deviceModel.update({ where: { id: first }, data: { seriesId: series.id, seriesPosition: 1 } });
    await prisma.deviceModel.update({ where: { id: second }, data: { seriesId: series.id, seriesPosition: 0 } });
    return { iphone, series };
  }

  it("donne les marques avec leurs séries et leurs modèles, sans les marques ni les séries vides", async () => {
    const { iphone, series } = await catalog();
    const response = await (await admin()).get("/admin/part-devices").expect(200);
    expect(response.body.data).toEqual([
      {
        id: iphone.id,
        name: "iPhone",
        category: "Smartphones",
        kind: "phone",
        series: [{ id: series.id, name: "iPhone 13", models: [{ id: second, name: "iPhone 13 Pro" }, { id: first, name: "iPhone 13" }] }],
      },
    ]);
  });

  it("le technicien, le vendeur et le responsable la lisent, un client reçoit 403", async () => {
    for (const role of ["technician", "seller", "order_manager"] as const) {
      await (await loginAs(role, `${role}@test.dz`)).agent.get("/admin/part-devices").expect(200);
    }
    await (await loginAs("customer", "client@test.dz")).agent.get("/admin/part-devices").expect(403);
  });
});
