import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/config/db.js";
import { createCatalog, loginAs, resetDb } from "./helpers.js";

// Une fiche sans stock (28/12) : ses textes se complètent depuis le back-office, comme celles qui ont des variantes.
beforeEach(resetDb);

async function sheet() {
  const { phone } = await createCatalog();
  const product = await prisma.product.findUniqueOrThrow({ where: { id: phone.id } });
  const body = { name: product.name, categoryId: product.categoryId, brandId: product.brandId, deviceModelId: product.deviceModelId, specs: { Puce: "A18" }, variants: [] };
  return { product, body };
}

describe("PUT /admin/products/:id sans variante", () => {
  it("enregistre les caractéristiques d'une fiche qui n'a aucune variante", async () => {
    const { product, body } = await sheet();
    await prisma.productVariant.deleteMany({ where: { productId: product.id } });
    const { agent } = await loginAs("admin");
    const response = await agent.patch(`/admin/products/${product.id}`).send(body);
    expect(response.status).toBe(200);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).specs).toEqual({ Puce: "A18" });
  });

  it("refuse toujours de vider d'un coup les variantes d'une fiche", async () => {
    const { product, body } = await sheet();
    const before = await prisma.productVariant.count({ where: { productId: product.id } });
    const { agent } = await loginAs("admin");
    const response = await agent.patch(`/admin/products/${product.id}`).send(body);
    expect(response.status).toBe(400);
    expect(await prisma.productVariant.count({ where: { productId: product.id } })).toBe(before);
  });

  it("refuse toujours de créer un produit sans variante", async () => {
    const { body } = await sheet();
    const { agent } = await loginAs("admin");
    expect((await agent.post("/admin/products").send({ ...body, name: "Autre fiche" })).status).toBe(400);
  });
});
