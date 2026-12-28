import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/config/db.js";
import { createCatalog, loginAs, previewThenOrder, resetDb } from "./helpers.js";

// Des appareils identiques venus de plusieurs pays (28/12) : une seule variante, le pays sur chaque appareil.
let catalog: Awaited<ReturnType<typeof createCatalog>>;
let admin: Awaited<ReturnType<typeof loginAs>>["agent"];

beforeEach(async () => {
  await resetDb();
  catalog = await createCatalog();
  ({ agent: admin } = await loginAs("admin"));
});

const lot = (variant: Record<string, unknown>) => ({
  name: "Samsung Galaxy S24 Ultra",
  categoryId: catalog.phones.id,
  deviceModelId: catalog.galaxy.id,
  variants: [{ options: { Stockage: "256 Go" }, price: 215000, warrantyMonths: 6, condition: "refurbished", withBox: false, ...variant }],
});
const split = (...pairs: [string, number][]) => pairs.map(([origin, quantity]) => ({ origin, quantity }));
const total = (pairs: { quantity: number }[]) => pairs.reduce((sum, pair) => sum + pair.quantity, 0);

async function created(origins = split(["Europe", 3], ["Canada", 2], ["Dubaï", 1])) {
  const response = await admin.post("/admin/products").send(lot({ stock: total(origins), origins }));
  expect(response.status).toBe(201);
  const variant = await prisma.productVariant.findFirstOrThrow({ where: { productId: response.body.data.id } });
  return { productId: response.body.data.id as number, slug: response.body.data.slug as string, variant };
}
// « SMART0001 Europe » : chaque appareil en stock et son pays.
const units = async () =>
  (await prisma.variantUnit.findMany({ where: { available: true }, orderBy: { id: "asc" }, include: { variant: true } })).map(
    (unit) => `${unit.reference} ${unit.origin ?? unit.variant.origin}`,
  );
const shop = async (slug: string) =>
  (await request(app).get(`/products/${slug}`)).body.data.variants.map((v: { reference: string; origin: string; stock: number }) => [v.origin, v.stock, v.reference]);
const items = async () => prisma.orderItem.findMany({ orderBy: { id: "asc" } });
const order = (reference: string, quantity = 1) => previewThenOrder([{ reference, quantity }], { acceptLimitations: true });

describe("créer un lot venu de plusieurs pays", () => {
  it("donne à chaque appareil sa référence et son pays", async () => {
    const { variant } = await created();
    expect(variant.origin).toBeNull();
    expect(variant.stock).toBe(6);
    expect(await units()).toEqual(["SMART0001 Europe", "SMART0002 Europe", "SMART0003 Europe", "SMART0004 Canada", "SMART0005 Canada", "SMART0006 Dubaï"]);
  });

  it("avec un seul pays, reste une variante ordinaire", async () => {
    const { variant } = await created(split(["Europe", 2]));
    expect(variant.origin).toBe("Europe");
    expect((await prisma.variantUnit.findMany()).map((unit) => unit.origin)).toEqual([null, null]);
  });

  it("refuse des quantités qui ne font pas le stock, et un pays écrit deux fois", async () => {
    expect((await admin.post("/admin/products").send(lot({ stock: 5, origins: split(["Europe", 3], ["Canada", 1]) }))).status).toBe(400);
    expect((await admin.post("/admin/products").send(lot({ stock: 4, origins: split(["Europe", 3], ["Europe", 1]) }))).status).toBe(400);
  });
});

describe("modifier le lot", () => {
  const save = (productId: number, variantId: number, origins: ReturnType<typeof split>, loadedStock: number) =>
    admin.patch(`/admin/products/${productId}`).send(lot({ id: variantId, stock: total(origins), loadedStock, origins }));

  it("un arrivage d'un nouveau pays ne change pas les étiquettes déjà collées", async () => {
    const { productId, variant } = await created(split(["Europe", 2]));
    expect((await save(productId, variant.id, split(["Europe", 2], ["Canada", 2]), 2)).status).toBe(200);
    expect(await units()).toEqual(["SMART0001 Europe", "SMART0002 Europe", "SMART0003 Canada", "SMART0004 Canada"]);
  });

  it("corrige une répartition fausse sans créer d'appareil", async () => {
    const { productId, variant } = await created(split(["Europe", 2], ["Canada", 1]));
    expect((await save(productId, variant.id, split(["Europe", 1], ["Canada", 2]), 3)).status).toBe(200);
    expect(await units()).toEqual(["SMART0001 Europe", "SMART0002 Canada", "SMART0003 Canada"]);
  });

  it("revient à un seul pays", async () => {
    const { productId, variant } = await created(split(["Europe", 1], ["Canada", 1]));
    expect((await save(productId, variant.id, split(["Canada", 2]), 2)).status).toBe(200);
    expect(await units()).toEqual(["SMART0001 Canada", "SMART0002 Canada"]);
  });

  it("rend le pays de chaque appareil à la fiche", async () => {
    const { productId } = await created(split(["Europe", 1], ["Canada", 1]));
    const fiche = await admin.get(`/admin/products/${productId}`);
    expect(fiche.body.data.variants[0].units).toEqual([
      { reference: "SMART0001", origin: "Europe" },
      { reference: "SMART0002", origin: "Canada" },
    ]);
  });
});

describe("le client choisit le pays", () => {
  it("voit un choix par pays, avec son stock", async () => {
    const { slug } = await created();
    expect(await shop(slug)).toEqual([
      ["Europe", 3, "SMART0001"],
      ["Canada", 2, "SMART0004"],
      ["Dubaï", 1, "SMART0006"],
    ]);
  });

  it("reçoit un appareil du pays choisi, écrit sur la commande", async () => {
    await created();
    expect((await order("SMART0004", 2)).status).toBe(201);
    const sold = await items();
    expect(sold.map((item) => item.reference)).toEqual(["SMART0004", "SMART0005"]);
    for (const item of sold) {
      expect(item.options).toMatchObject({ Origine: "Canada" });
      expect(item.conditionReport).toContain("Origine : Canada");
      expect(item.conditionReport).toContain(`Réf. ${item.reference}`);
    }
  });

  it("garde son choix quand le premier appareil du pays vient d'être pris", async () => {
    const { slug } = await created();
    await order("SMART0004");
    expect(await shop(slug)).toContainEqual(["Canada", 1, "SMART0004"]);
    expect((await order("SMART0004")).status).toBe(201);
    expect((await items()).map((item) => item.reference)).toEqual(["SMART0004", "SMART0005"]);
  });

  it("ne prend jamais dans un autre pays", async () => {
    await created();
    expect((await order("SMART0006", 2)).status).toBeGreaterThanOrEqual(400);
    await order("SMART0006");
    expect((await order("SMART0006")).status).toBeGreaterThanOrEqual(400);
    expect((await units()).length).toBe(5);
  });

  it("peut commander deux pays à la fois", async () => {
    await created();
    const response = await previewThenOrder([{ reference: "SMART0001", quantity: 1 }, { reference: "SMART0004", quantity: 1 }], { acceptLimitations: true });
    expect(response.status).toBe(201);
    expect((await items()).map((item) => (item.options as { Origine: string }).Origine).sort()).toEqual(["Canada", "Europe"]);
  });

  it("au Comptoir, l'appareil scanné garde son pays", async () => {
    await created();
    const sale = await admin.post("/admin/sales").send({ fullName: "Amine Test", phone: "0555 12 34 56", method: "cash", lines: [{ reference: "SMART0005", quantity: 1 }], acceptLimitations: true });
    expect(sale.status).toBe(201);
    expect((await items())[0]).toMatchObject({ reference: "SMART0005", options: { Origine: "Canada" } });
  });
});

describe("au Comptoir et à l'export", () => {
  it("la recherche propose chaque pays à part", async () => {
    await created(split(["Europe", 2], ["Canada", 1]));
    const found = await admin.get("/admin/variants").query({ q: "S24" });
    const hits = found.body.data.map((hit: { origin: string; stock: number; reference: string }) => [hit.origin, hit.stock, hit.reference]);
    expect(hits.sort()).toEqual([["Canada", 1, "SMART0003"], ["Europe", 2, "SMART0001"]]);
  });
});

describe("arrivage et export d'un lot de plusieurs pays", () => {
  it("refuse un arrivage sans pays", async () => {
    const response = await admin.post("/admin/products").send(lot({ condition: "new", stock: 2, origins: split(["Europe", 1], ["Canada", 1]) }));
    const variant = await prisma.productVariant.findFirstOrThrow({ where: { productId: response.body.data.id } });
    const arrival = await admin.post(`/admin/variants/${variant.id}/arrivals`).send({ quantity: 2, unitCost: 100000, currentUnitCost: 100000 });
    expect(arrival.status).toBe(400);
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(2);
  });
});

describe("la référence montrée au client", () => {
  const sheets = async (slug: string) => (await request(app).get(`/products/${slug}`)).body.data.variants as { origin: string; stock: number; unitReference: string | null }[];

  it("est celle de l'appareil qui reste, jamais celle d'un appareil vendu", async () => {
    const { slug } = await created(split(["Europe", 1], ["Canada", 2]));
    await order("SMART0002");
    expect((await sheets(slug)).map((v) => [v.origin, v.stock, v.unitReference])).toEqual([["Europe", 1, "SMART0001"], ["Canada", 1, "SMART0003"]]);
  });

  it("n'est pas donnée tant qu'il y en a plusieurs", async () => {
    const { slug } = await created(split(["Europe", 3]));
    expect((await sheets(slug))[0].unitReference).toBeNull();
  });
});
