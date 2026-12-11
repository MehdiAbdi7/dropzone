import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/config/db.js";
import { createCatalog, loginAs, resetDb } from "./helpers.js";

// La page « Produits et stock » (10/12) : le tableau montre le prix de l'occasion à côté de celui du neuf.
beforeEach(resetDb);

describe("GET /admin/products, le prix de l'occasion", () => {
  it("donne le moins cher des occasions en stock, et null sans occasion", async () => {
    const { phone, charger } = await createCatalog();
    await prisma.productVariant.createMany({
      data: [
        { productId: phone.id, reference: "OCC-A", price: 120_000, stock: 1, condition: "refurbished" },
        { productId: phone.id, reference: "OCC-B", price: 99_000, stock: 1, condition: "refurbished" },
        // Déjà vendue : son prix ne compte plus.
        { productId: phone.id, reference: "OCC-C", price: 50_000, stock: 0, condition: "refurbished" },
      ],
    });
    const { agent } = await loginAs("admin");
    const { data } = (await agent.get("/admin/products")).body;
    const row = (id: number) => data.find((product: { id: number }) => product.id === id);
    expect(row(phone.id).usedPrice).toBe(99_000);
    expect(row(charger.id).usedPrice).toBeNull();
  });
});
