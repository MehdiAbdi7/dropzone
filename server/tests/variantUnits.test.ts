import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/config/db.js";
import { createCatalog, loginAs, previewThenOrder, resetDb } from "./helpers.js";

// Une référence par appareil (27/12).
let catalog: Awaited<ReturnType<typeof createCatalog>>;
let admin: Awaited<ReturnType<typeof loginAs>>["agent"];

beforeEach(async () => {
  await resetDb();
  catalog = await createCatalog();
  ({ agent: admin } = await loginAs("admin"));
});

const phone = (variant: Record<string, unknown>) => ({
  name: "Samsung Galaxy S24 Ultra",
  categoryId: catalog.phones.id,
  deviceModelId: catalog.galaxy.id,
  variants: [{ options: { Stockage: "256 Go" }, price: 215000, warrantyMonths: 12, ...variant }],
});

async function created(stock: number) {
  const response = await admin.post("/admin/products").send(phone({ stock }));
  expect(response.status).toBe(201);
  const variant = await prisma.productVariant.findFirstOrThrow({ where: { productId: response.body.data.id }, include: { units: { orderBy: { id: "asc" } } } });
  return { productId: response.body.data.id as number, variant };
}

const references = async (variantId: number) =>
  (await prisma.variantUnit.findMany({ where: { variantId }, orderBy: { id: "asc" } })).map((unit) => unit.reference);

describe("créer un appareil en plusieurs exemplaires", () => {
  it("donne une référence à chacun, la première étant celle de la variante", async () => {
    const { variant } = await created(3);
    expect(variant.units.map((unit) => unit.reference)).toEqual(["SMART0001", "SMART0002", "SMART0003"]);
    expect(variant.reference).toBe("SMART0001");
  });

  it("ne donne jamais à une nouvelle variante la référence d'un appareil", async () => {
    const { productId, variant } = await created(3);
    const two = [
      { id: variant.id, options: { Stockage: "256 Go" }, price: 215000, warrantyMonths: 12, stock: 3, loadedStock: 3 },
      { options: { Stockage: "512 Go" }, price: 235000, warrantyMonths: 12, stock: 2 },
    ];
    const saved = await admin.patch(`/admin/products/${productId}`).send({ ...phone({}), variants: two });
    expect(saved.status).toBe(200);
    const all = (await prisma.variantUnit.findMany({ orderBy: { id: "asc" } })).map((unit) => unit.reference);
    expect(all).toEqual(["SMART0001", "SMART0002", "SMART0003", "SMART0004", "SMART0005"]);
  });

  it("ajoute plusieurs couleurs d'un coup : chaque variante porte la référence d'un de SES appareils", async () => {
    const { productId, variant } = await created(1);
    const kept = { id: variant.id, options: { Stockage: "256 Go" }, price: 215000, warrantyMonths: 12, stock: 1, loadedStock: 1 };
    const lot = [
      kept,
      { options: { Stockage: "512 Go" }, price: 235000, warrantyMonths: 12, stock: 3 },
      { options: { Stockage: "1 To" }, price: 265000, warrantyMonths: 12, stock: 2 },
    ];
    expect((await admin.patch(`/admin/products/${productId}`).send({ ...phone({}), variants: lot })).status).toBe(200);
    const rows = await prisma.productVariant.findMany({ where: { productId }, include: { units: true } });
    for (const row of rows) expect(row.units.map((unit) => unit.reference)).toContain(row.reference);
    expect(await prisma.variantUnit.count()).toBe(6);
  });

  it("refuse une référence tapée déjà prise par un appareil", async () => {
    await created(2);
    const response = await admin.post("/admin/products").send({ name: "Câble essai", categoryId: catalog.accessories.id, variants: [{ price: 500, stock: 1, reference: "SMART0002" }] });
    expect(response.status).toBe(409);
  });

  it("n'en crée pas pour un accessoire", async () => {
    const response = await admin.post("/admin/products").send({ name: "Câble essai", categoryId: catalog.accessories.id, variants: [{ price: 500, stock: 10 }] });
    expect(response.status).toBe(201);
    expect(await prisma.variantUnit.count()).toBe(0);
  });
});

describe("modifier le stock", () => {
  it("monter le stock crée les références qui manquent", async () => {
    const { productId, variant } = await created(2);
    const saved = await admin.patch(`/admin/products/${productId}`).send(phone({ id: variant.id, stock: 4, loadedStock: 2 }));
    expect(saved.status).toBe(200);
    expect(await references(variant.id)).toEqual(["SMART0001", "SMART0002", "SMART0003", "SMART0004"]);
  });

  it("refuse de baisser le stock d'une variante à appareils", async () => {
    const { productId, variant } = await created(3);
    const saved = await admin.patch(`/admin/products/${productId}`).send(phone({ id: variant.id, stock: 2, loadedStock: 3 }));
    expect(saved.status).toBe(400);
    expect(await references(variant.id)).toHaveLength(3);
  });

  it("enregistre un autre changement sans toucher aux références", async () => {
    const { productId, variant } = await created(2);
    const saved = await admin.patch(`/admin/products/${productId}`).send(phone({ id: variant.id, stock: 2, loadedStock: 2, price: 200000 }));
    expect(saved.status).toBe(200);
    expect(await references(variant.id)).toEqual(["SMART0001", "SMART0002"]);
  });
});

const stock = async (variantId: number) => (await prisma.productVariant.findUniqueOrThrow({ where: { id: variantId } })).stock;
const free = async (variantId: number) => (await prisma.variantUnit.findMany({ where: { variantId, available: true }, orderBy: { id: "asc" } })).map((unit) => unit.reference);
const soldItems = async () => (await prisma.orderItem.findMany({ orderBy: { id: "asc" } })).map(({ reference, quantity, unitCost }) => ({ reference, quantity, unitCost }));
const counter = (reference: string) => admin.post("/admin/sales").send({ fullName: "Amine Test", phone: "0555 12 34 56", method: "cash", lines: [{ reference, quantity: 1 }] });

describe("vendre un appareil en plusieurs exemplaires", () => {
  async function lot() {
    const made = await created(3);
    await prisma.productVariant.update({ where: { id: made.variant.id }, data: { purchasePrice: 180000 } });
    return made;
  }

  it("écrit sur la commande une référence par appareil, les plus anciennes d'abord", async () => {
    const { variant } = await lot();
    expect((await previewThenOrder([{ reference: "SMART0001", quantity: 2 }])).status).toBe(201);
    expect(await soldItems()).toEqual([
      { reference: "SMART0001", quantity: 1, unitCost: 180000 },
      { reference: "SMART0002", quantity: 1, unitCost: 180000 },
    ]);
    expect(await stock(variant.id)).toBe(1);
    expect(await free(variant.id)).toEqual(["SMART0003"]);
  });

  it("continue avec la référence suivante quand la première est partie", async () => {
    const { variant } = await lot();
    await previewThenOrder([{ reference: "SMART0001", quantity: 1 }]);
    expect((await previewThenOrder([{ reference: "SMART0001", quantity: 1 }])).status).toBe(201);
    expect((await soldItems()).map((item) => item.reference)).toEqual(["SMART0001", "SMART0002"]);
    expect(await free(variant.id)).toEqual(["SMART0003"]);
  });

  it("au Comptoir, donne l'appareil scanné et refuse de le vendre deux fois", async () => {
    const { variant } = await lot();
    expect((await counter("SMART0003")).status).toBe(201);
    expect(await soldItems()).toEqual([{ reference: "SMART0003", quantity: 1, unitCost: 180000 }]);
    expect(await free(variant.id)).toEqual(["SMART0001", "SMART0002"]);
    expect((await counter("SMART0003")).status).toBeGreaterThanOrEqual(400);
    expect(await stock(variant.id)).toBe(2);
  });

  it("rend les appareils quand la commande est annulée", async () => {
    const { variant } = await lot();
    await previewThenOrder([{ reference: "SMART0001", quantity: 2 }]);
    const order = await prisma.order.findFirstOrThrow();
    expect((await admin.patch(`/admin/orders/${order.id}/status`).send({ status: "cancelled" })).status).toBe(200);
    expect(await stock(variant.id)).toBe(3);
    expect(await free(variant.id)).toEqual(["SMART0001", "SMART0002", "SMART0003"]);
  });
});

describe("retrouver un appareil par sa référence", () => {
  async function lot() {
    const made = await created(3);
    await prisma.productVariant.update({ where: { id: made.variant.id }, data: { purchasePrice: 180000, serialNumber: "IMEI-1" } });
    return made;
  }

  it("au Comptoir, la recherche rend l'appareil cherché", async () => {
    await lot();
    const found = await admin.get("/admin/variants").query({ q: "SMART0002" });
    expect(found.body.data.map((hit: { reference: string }) => hit.reference)).toEqual(["SMART0002"]);
  });

  it("sur la liste des produits, une référence d'appareil retrouve la fiche", async () => {
    const { productId } = await lot();
    const found = await admin.get("/admin/products").query({ q: "SMART0003" });
    expect(found.body.data.map((product: { id: number }) => product.id)).toEqual([productId]);
  });

  it("garde une ligne par appareil quand on augmente la quantité d'une commande", async () => {
    const { variant } = await lot();
    await previewThenOrder([{ reference: "SMART0001", quantity: 1 }]);
    const order = await prisma.order.findFirstOrThrow({ include: { items: true } });
    const edited = await admin.patch(`/admin/orders/${order.id}`).send({ lines: [{ id: order.items[0].id, quantity: 3, unitPrice: order.items[0].unitPrice }] });
    expect(edited.status).toBe(200);
    expect((await soldItems()).map((item) => [item.reference, item.quantity, item.unitCost])).toEqual([
      ["SMART0001", 1, 180000],
      ["SMART0002", 1, 180000],
      ["SMART0003", 1, 180000],
    ]);
    expect(await free(variant.id)).toEqual([]);
    expect(await stock(variant.id)).toBe(0);
  });

  it("ne redonne pas à un appareil la référence d'un autre déjà vendu avant la mise à jour", async () => {
    const { productId, variant } = await created(1);
    // Le stock d'avant le 27/12 : vendu sans appareil listé.
    await prisma.variantUnit.deleteMany();
    await previewThenOrder([{ reference: "SMART0001", quantity: 1 }]);
    await admin.patch(`/admin/products/${productId}`).send(phone({ id: variant.id, stock: 2, loadedStock: 0 }));
    expect(await references(variant.id)).toEqual(["SMART0002", "SMART0003"]);
    // Et si la vente d'avant est annulée, son appareil revient sous sa référence.
    const order = await prisma.order.findFirstOrThrow();
    await admin.patch(`/admin/orders/${order.id}/status`).send({ status: "cancelled" });
    expect((await free(variant.id)).sort()).toEqual(["SMART0001", "SMART0002", "SMART0003"]);
    expect(await stock(variant.id)).toBe(3);
  });
});

describe("retirer un appareil", () => {
  it("baisse le stock quand on dit lequel", async () => {
    const { productId, variant } = await created(3);
    const saved = await admin.patch(`/admin/products/${productId}`).send(phone({ id: variant.id, stock: 2, loadedStock: 3, removedReferences: ["SMART0002"] }));
    expect(saved.status).toBe(200);
    expect(await references(variant.id)).toEqual(["SMART0001", "SMART0003"]);
    expect(await stock(variant.id)).toBe(2);
  });

  it("refuse un nombre qui ne correspond pas", async () => {
    const { productId, variant } = await created(3);
    const saved = await admin.patch(`/admin/products/${productId}`).send(phone({ id: variant.id, stock: 1, loadedStock: 3, removedReferences: ["SMART0002"] }));
    expect(saved.status).toBe(400);
    expect(await references(variant.id)).toHaveLength(3);
  });
});

describe("un lot à la batterie « entre deux » et mis en Bonne affaire", () => {
  const lot = (over: Record<string, unknown> = {}) => ({
    options: { Stockage: "128 Go" },
    price: 95000,
    stock: 2,
    warrantyMonths: 6,
    condition: "refurbished",
    withBox: false,
    batteryHealth: 86,
    batteryHealthMax: 94,
    ...over,
  });
  const create = (variant: Record<string, unknown>) => admin.post("/admin/products").send({ ...phone({}), variants: [variant] });

  it("garde la fourchette, la montre au client et l'écrit sur la commande", async () => {
    const made = await create(lot({ featured: true }));
    expect(made.status).toBe(201);
    const shop = await request(app).get(`/products/${made.body.data.slug}`);
    expect(shop.body.data.variants[0]).toMatchObject({ batteryHealth: 86, batteryHealthMax: 94, featured: true });
    await previewThenOrder([{ reference: "SMART0001", quantity: 1 }], { acceptLimitations: true });
    expect((await prisma.orderItem.findFirstOrThrow()).conditionReport).toContain("Batterie 86 à 94 %");
  });

  it("refuse une fourchette à l'envers", async () => {
    expect((await create(lot({ batteryHealth: 94, batteryHealthMax: 86 }))).status).toBe(400);
  });

  // 30/12, demande de Mehdi : l'accueil montre une seule couleur par modèle, la première de cette liste.
  it("dans un lot, montre la couleur la plus en stock, puis la dernière remplie ; un nouvel arrivage repasse devant", async () => {
    const colors = async () => {
      const { body } = await request(app).get("/products").query({ sort: "arrivages", condition: "affaire", enstock: "1" });
      return body.data.flatMap((card: { arrivalColor: string | null }) => card.arrivalColor ?? []);
    };
    const color = (name: string, reference: string, stock: number) => lot({ reference, stock, options: { Stockage: "128 Go", Couleur: name } });
    const made = await admin.post("/admin/products").send({ ...phone({}), variants: [color("Bleu", "LOT-1", 1), color("Noir", "LOT-2", 4), color("Vert", "LOT-3", 1)] });
    expect(made.status).toBe(201);
    expect(await colors()).toEqual(["Noir", "Vert", "Bleu"]);

    const variants = await prisma.productVariant.findMany({ where: { productId: made.body.data.id }, orderBy: { id: "asc" }, select: { id: true } });
    const saved = [color("Bleu", "LOT-1", 2), color("Noir", "LOT-2", 4), color("Vert", "LOT-3", 1)].map((variant, index) => ({ ...variant, id: variants[index]!.id }));
    await admin.patch(`/admin/products/${made.body.data.id}`).send({ ...phone({}), variants: saved }).expect(200);
    expect(await colors()).toEqual(["Bleu", "Noir", "Vert"]);

    await admin.patch(`/admin/products/${made.body.data.id}`).send({ ...phone({}), variants: [...saved, color("Rose", "LOT-4", 1), color("Jaune", "LOT-5", 3)] }).expect(200);
    expect(await colors()).toEqual(["Jaune", "Rose", "Bleu", "Noir", "Vert"]);

    // Le Vert mis en brouillon puis republié passe devant, même avec le plus petit stock.
    const all = await prisma.productVariant.findMany({ where: { productId: made.body.data.id }, orderBy: { id: "asc" }, select: { id: true } });
    const five = [...saved, color("Rose", "LOT-4", 1), color("Jaune", "LOT-5", 3)].map((variant, index) => ({ ...variant, id: all[index]!.id }));
    for (const status of ["draft", "published"]) {
      const variants = five.map((variant, index) => (index === 2 ? { ...variant, status } : variant));
      await admin.patch(`/admin/products/${made.body.data.id}`).send({ ...phone({}), variants }).expect(200);
    }
    expect(await colors()).toEqual(["Vert", "Jaune", "Rose", "Bleu", "Noir"]);
  });

  it("met la Bonne affaire en tête des derniers arrivages, même arrivée avant", async () => {
    await create(lot({ featured: true }));
    await prisma.productVariant.updateMany({ where: { featured: true }, data: { stockedAt: new Date("2026-01-01") } });
    const arrivals = await request(app).get("/products").query({ sort: "arrivages", category: "smartphones" });
    expect(arrivals.body.data[0]).toMatchObject({ arrivalReference: "SMART0001", arrivalFeatured: true, arrivalBattery: 86, arrivalBatteryMax: 94 });
    expect(arrivals.body.data.length).toBeGreaterThan(1);
  });
});
