import { describe, expect, it } from "vitest";
import { seriesLayout } from "./seriesLayout";

describe("la place des mini-affiches", () => {
  it("remplit toujours la dernière ligne, case d'aide comprise", () => {
    for (let count = 3; count <= 20; count++) {
      for (const { cols, rows, left } of Object.values(seriesLayout(count))) {
        expect(count + left).toBe(cols * rows);
        expect(left).toBeLessThan(cols);
      }
    }
  });

  it("donne une ligne entière à l'aide sous une ou deux séries", () => {
    expect(seriesLayout(1).phone).toEqual({ cols: 1, rows: 2, left: 1 });
    expect(seriesLayout(2).phone).toEqual({ cols: 2, rows: 2, left: 2 });
  });

  it("garde les onze séries d'iPhone trois par trois au téléphone et deux colonnes sur ordinateur", () => {
    expect(seriesLayout(11).phone).toEqual({ cols: 3, rows: 4, left: 1 });
    expect(seriesLayout(11).desktop).toEqual({ cols: 2, rows: 6, left: 1 });
  });
});
