import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/config/db.js";
import { numberVariants, planReferences, type VariantRow } from "../src/scripts/lib/numberVariants.js";
import { createCatalog, resetDb } from "./helpers.js";

// Donner une référence (le code-barres de l'étiquette) à chaque variante qui n'en a pas (11/12).
const row = (id: number, kind: VariantRow["kind"], reference: string | null = null): VariantRow => ({ id, kind, reference });

describe("planReferences : le plan, sans base", () => {
  it("numérote chaque famille à partir de zéro : SMART0001 pour un smartphone, 00001 pour un PC", () => {
    const plan = planReferences([row(1, "phone"), row(2, "phone"), row(3, "laptop"), row(4, "accessory")]);
    expect(plan.map((item) => item.reference)).toEqual(["SMART0001", "SMART0002", "00001", "ACC0001"]);
  });

  it("continue après le plus grand numéro déjà pris dans la famille, et ne touche jamais une référence posée", () => {
    const plan = planReferences([row(1, "phone", "SMART0893"), row(2, "phone"), row(3, "laptop", "51057"), row(4, "laptop")]);
    expect(plan).toEqual([
      { id: 2, kind: "phone", reference: "SMART0894" },
      { id: 4, kind: "laptop", reference: "51058" },
    ]);
  });

  it("ne donne jamais deux fois la même référence, même si elle est déjà prise dans une autre famille", () => {
    // « ACC0001 » posée à la main sur un smartphone : l'accessoire suivant saute ce numéro.
    const plan = planReferences([row(1, "phone", "ACC0001"), row(2, "accessory")]);
    expect(plan).toEqual([{ id: 2, kind: "accessory", reference: "ACC0002" }]);
  });

  it("numérote dans l'ordre des identifiants, quel que soit l'ordre reçu, et ignore la casse", () => {
    const plan = planReferences([row(9, "phone"), row(2, "phone", "smart0010"), row(5, "phone")]);
    expect(plan.map((item) => [item.id, item.reference])).toEqual([
      [5, "SMART0011"],
      [9, "SMART0012"],
    ]);
  });

  it("une variante déjà numérotée seule ne donne rien à faire", () => {
    expect(planReferences([row(1, "phone", "SMART0001")])).toEqual([]);
  });
});

describe("numberVariants : sur la base de test", () => {
  beforeEach(async () => {
    await resetDb();
    await createCatalog();
  });

  const references = async () => (await prisma.productVariant.findMany({ select: { sku: true, reference: true } })).map((variant) => variant.reference);

  it("la simulation ne change rien", async () => {
    const before = await references();
    const plan = await numberVariants(prisma, { apply: false });
    expect(plan.length).toBeGreaterThan(0);
    expect(await references()).toEqual(before);
  });

  it("écrit une référence unique à chaque variante, garde celles déjà posées, et ne fait rien de plus au second passage", async () => {
    const phone = await prisma.productVariant.findFirstOrThrow({ where: { product: { category: { kind: "phone" } }, reference: null } });
    await prisma.productVariant.update({ where: { id: phone.id }, data: { reference: "SMART0893" } });

    const plan = await numberVariants(prisma, { apply: true });
    expect(plan.length).toBeGreaterThan(0);

    const all = await references();
    expect(all.every((reference) => reference !== null)).toBe(true);
    expect(new Set(all).size).toBe(all.length);
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: phone.id } })).reference).toBe("SMART0893");
    const phones = await prisma.productVariant.findMany({ where: { product: { category: { kind: "phone" } } }, select: { reference: true } });
    expect(phones.every((variant) => /^SMART\d{4}$/.test(variant.reference ?? ""))).toBe(true);
    expect(plan.filter((item) => item.kind === "phone").every((item) => Number(item.reference.slice(5)) > 893)).toBe(true);

    expect(await numberVariants(prisma, { apply: true })).toEqual([]);
  });
});
