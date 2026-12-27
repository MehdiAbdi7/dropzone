import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/config/db.js";
import { assignUnits } from "../src/scripts/lib/assignUnits.js";
import { createCatalog, resetDb } from "./helpers.js";

beforeEach(async () => {
  await resetDb();
  await createCatalog();
});

const run = () => prisma.$transaction((tx) => assignUnits(tx));

describe("assignUnits", () => {
  it("donne une référence à chaque appareil en stock, la première étant celle de la variante, et rien aux accessoires", async () => {
    await prisma.productVariant.update({ where: { reference: "IP-NEW-256" }, data: { stock: 3 } });
    await run();
    const variant = await prisma.productVariant.findUniqueOrThrow({ where: { reference: "IP-NEW-256" }, include: { units: { orderBy: { id: "asc" } } } });
    expect(variant.units).toHaveLength(3);
    expect(variant.units[0].reference).toBe("IP-NEW-256");
    expect(await prisma.variantUnit.count({ where: { variant: { product: { category: { kind: "accessory" } } } } })).toBe(0);
  });

  it("ne change rien quand on le relance", async () => {
    await run();
    const count = await prisma.variantUnit.count();
    expect(await run()).toEqual([]);
    expect(await prisma.variantUnit.count()).toBe(count);
  });
});
