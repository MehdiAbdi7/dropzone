import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/config/db.js";
import { createCatalog, loginAs, previewThenOrder, resetDb } from "./helpers.js";

// Une fiche produit restée ouverte (13/12) : une vente passe pendant ce temps, puis « Enregistrer » renvoie le stock
// lu à l'ouverture. Sans contrôle, l'appareil vendu revenait en stock.
let catalog: Awaited<ReturnType<typeof createCatalog>>;
let admin: Awaited<ReturnType<typeof loginAs>>["agent"];

beforeEach(async () => {
  await resetDb();
  catalog = await createCatalog();
  ({ agent: admin } = await loginAs("admin"));
});

const body = (variant: { id?: number; price?: number; stock: number; loadedStock?: number }) => ({
  name: "Samsung Galaxy S24 Ultra",
  description: "Titane et S Pen",
  categoryId: catalog.phones.id,
  deviceModelId: catalog.galaxy.id,
  status: "published",
  variants: [{ reference: "S24U-256", options: { Stockage: "256 Go" }, price: 215000, warrantyMonths: 12, ...variant }],
});

// La fiche telle que le back-office l'a lue, avec 3 en stock.
async function opened() {
  const created = await admin.post("/admin/products").send(body({ stock: 3 }));
  const productId: number = created.body.data.id;
  const detail = await admin.get(`/admin/products/${productId}`);
  return { productId, variantId: detail.body.data.variants[0].id as number };
}

const stockOf = async () => (await prisma.productVariant.findUniqueOrThrow({ where: { reference: "S24U-256" } })).stock;

describe("enregistrer une fiche restée ouverte", () => {
  it("refuse si une vente a changé le stock, qui reste celui d'après la vente", async () => {
    const { productId, variantId } = await opened();
    expect((await previewThenOrder([{ reference: "S24U-256", quantity: 1 }])).status).toBe(201);

    const saved = await admin.patch(`/admin/products/${productId}`).send(body({ id: variantId, price: 210000, stock: 3, loadedStock: 3 }));

    expect(saved.status).toBe(409);
    expect(saved.body.error.message).toContain("S24U-256");
    expect(await stockOf()).toBe(2);
  });

  it("enregistre quand le stock n'a pas bougé, même en le changeant", async () => {
    const { productId, variantId } = await opened();
    const saved = await admin.patch(`/admin/products/${productId}`).send(body({ id: variantId, stock: 5, loadedStock: 3 }));
    expect(saved.status).toBe(200);
    expect(await stockOf()).toBe(5);
  });
});

// Sans le code, la fiche arrive sans prix d'achat et repart avec `null` : l'enregistrer ne doit rien effacer (13/12).
describe("la fiche enregistrée par le responsable magasin", () => {
  it("est refusée au compte Magasin, et le prix d'achat reste", async () => {
    const { productId, variantId } = await opened();
    await prisma.productVariant.update({ where: { id: variantId }, data: { purchasePrice: 150000 } });
    const { agent } = await loginAs("store_manager", "magasin@test.dz");
    await agent.patch(`/admin/products/${productId}`).send({ ...body({ id: variantId, stock: 3, loadedStock: 3 }) }).expect(403);
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variantId } })).purchasePrice).toBe(150000);
  });
});
