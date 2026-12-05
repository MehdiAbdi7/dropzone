import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/config/db.js";
import { createCatalog, loginAs, resetDb } from "./helpers.js";

describe("GET /admin/models : la série de chaque modèle", () => {
  let catalog: Awaited<ReturnType<typeof createCatalog>>;

  beforeEach(async () => {
    await resetDb();
    catalog = await createCatalog();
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
