import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/config/db.js";
import { newReferences, planReferences, referencer, type VariantRow } from "../src/modules/products/reference.js";
import { createCatalog, resetDb } from "./helpers.js";

// La référence, seul code d'une variante depuis le retrait de la référence (12/12) : le numéro suivant de sa famille.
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

describe("referencer : plusieurs références d'affilée, sans relire la base", () => {
  it("donne ACC0003 puis ACC0004 après ACC0002, sans toucher aux autres familles", () => {
    const next = referencer([
      { kind: "accessory", reference: "ACC0002" },
      { kind: "phone", reference: "SMART0010" },
    ]);
    expect([next("accessory"), next("accessory"), next("phone")]).toEqual(["ACC0003", "ACC0004", "SMART0011"]);
  });
});

describe("newReferences : sur la base de test", () => {
  beforeEach(async () => {
    await resetDb();
    await createCatalog();
  });

  it("donne les numéros suivants de la famille, jamais une référence déjà prise", async () => {
    const phone = await prisma.productVariant.findFirstOrThrow({ where: { product: { category: { kind: "phone" } } } });
    await prisma.productVariant.update({ where: { id: phone.id }, data: { reference: "SMART0893" } });
    const fresh = await newReferences(prisma, "phone", 2);
    expect(fresh).toEqual(["SMART0894", "SMART0895"]);
    expect(await newReferences(prisma, "phone", 0)).toEqual([]);
  });
});
