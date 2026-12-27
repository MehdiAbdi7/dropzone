import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/config/db.js";
import { createCatalog, loginAs, resetDb } from "./helpers.js";

describe("GET /admin/models : la série de chaque modèle", () => {
  let catalog: Awaited<ReturnType<typeof createCatalog>>;

  beforeEach(async () => {
    await resetDb();
    catalog = await createCatalog();
  });

  it("rend la photo principale de la fiche du modèle, ou null sans fiche", async () => {
    const product = await prisma.product.findFirstOrThrow({ where: { deviceModelId: catalog.iphone.id } });
    await prisma.productImage.createMany({
      data: [
        { productId: product.id, url: "https://example.test/dos.webp", position: 1 },
        { productId: product.id, url: "https://example.test/face.webp", position: 0 },
      ],
    });
    const { agent } = await loginAs("admin");
    const rows = (await agent.get("/admin/models")).body.data as { id: number; image: string | null; productId: number | null }[];
    expect(rows.find((row) => row.id === catalog.iphone.id)?.productId).toBe(product.id);
    expect(rows.find((row) => row.id === catalog.iphone.id)?.image).toBe("https://example.test/face.webp");
    expect(rows.find((row) => row.id === catalog.galaxy.id)?.image).toBeDefined();
  });

  it("rend le nom de la série, ou null sans série", async () => {
    const iphoneBrand = await prisma.brand.findFirstOrThrow({ where: { slug: "iphone" } });
    await prisma.series.create({
      data: { brandId: iphoneBrand.id, name: "iPhone 15", slug: "iphone-15", models: { connect: { id: catalog.iphone.id } } },
    });
    const { agent } = await loginAs("admin");
    const response = await agent.get("/admin/models");
    expect(response.status).toBe(200);
    const rows = response.body.data as { id: number; series: string | null }[];
    expect(rows.find((row) => row.id === catalog.iphone.id)?.series).toBe("iPhone 15");
    expect(rows.find((row) => row.id === catalog.galaxy.id)?.series).toBeNull();
  });
});

describe("POST /admin/models : la marque garde son orthographe", () => {
  beforeEach(async () => {
    await resetDb();
    await createCatalog();
  });

  it("reprend la marque déjà connue, quelle que soit la casse tapée", async () => {
    const { agent } = await loginAs("admin");
    const response = await agent.post("/admin/models").send({ brand: "apple", name: "iPhone 16", kind: "phone", releaseYear: 2024 });
    expect(response.status).toBe(201);
    expect(response.body.data.brand).toBe("Apple");
  });

  it("garde une marque nouvelle telle qu'elle est écrite", async () => {
    const { agent } = await loginAs("admin");
    const response = await agent.post("/admin/models").send({ brand: "Nothing", name: "Phone 3", kind: "phone", releaseYear: 2025 });
    expect(response.body.data.brand).toBe("Nothing");
  });
});
