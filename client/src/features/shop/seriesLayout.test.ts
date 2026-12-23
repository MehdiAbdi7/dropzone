import { describe, expect, it } from "vitest";
import { seriesLayout } from "./seriesLayout";

describe("la place des mini-affiches", () => {
  it("remplit toujours la dernière ligne, case d'aide comprise", () => {
    for (let count = 2; count <= 20; count++) {
      for (const { cols, rows, left } of Object.values(seriesLayout(count))) {
        expect(count + left).toBe(cols * rows);
        expect(left).toBeLessThan(cols);
      }
    }
  });

  it("garde les onze séries d'iPhone trois par trois au téléphone et deux colonnes sur ordinateur", () => {
    expect(seriesLayout(11).phone).toEqual({ cols: 3, rows: 4, left: 1 });
    expect(seriesLayout(11).desktop).toEqual({ cols: 2, rows: 6, left: 1 });
  });
});
