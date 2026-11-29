import { describe, expect, it } from "vitest";
import { labelRecord, SPEC_LINES_MAX } from "../src/modules/products/product.schema.js";

const lines = (count: number) => Object.fromEntries(Array.from({ length: count }, (_, i) => [`Ligne ${i + 1}`, "valeur"]));

describe("lignes d'un enregistrement", () => {
  it("les options restent limitees a 10", () => {
    expect(labelRecord(60).safeParse(lines(10)).success).toBe(true);
    expect(labelRecord(60).safeParse(lines(11)).success).toBe(false);
  });

  it("les caracteristiques d'un PC peuvent depasser 10 lignes", () => {
    const specs = labelRecord(120, SPEC_LINES_MAX);
    expect(specs.safeParse(lines(SPEC_LINES_MAX)).success).toBe(true);
    expect(specs.safeParse(lines(SPEC_LINES_MAX + 1)).success).toBe(false);
  });
});
