import { describe, expect, it } from "vitest";
import { bySeries } from "./seriesGroups";

const model = (name: string, series: string | null, releaseYear: number | null) => ({ name, series, releaseYear });

describe("bySeries", () => {
  it("range par série, la plus récente d'abord, les modèles dans l'ordre des noms", () => {
    const groups = bySeries([model("iPhone 16 Pro", "iPhone 16", 2024), model("iPhone 17", "iPhone 17", 2025), model("iPhone 16", "iPhone 16", 2024)]);
    expect(groups.map((group) => group.name)).toEqual(["iPhone 17", "iPhone 16"]);
    expect(groups[1].models.map((item) => item.name)).toEqual(["iPhone 16", "iPhone 16 Pro"]);
  });

  it("met les modèles sans série à la fin, même récents", () => {
    const groups = bySeries([model("Prototype", null, 2027), model("Galaxy S9", "Galaxy S9", 2018)]);
    expect(groups.map((group) => group.name)).toEqual(["Galaxy S9", "Sans série"]);
  });
});
