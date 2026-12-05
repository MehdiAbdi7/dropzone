import { describe, expect, it } from "vitest";
import type { DeviceModel } from "../api/catalogApi";
import { emptyVariant } from "../products/productDraft";
import { compatibleAfter, modelGroups, withoutLostModels } from "./modelGroups";

const m = (id: number, name: string, series?: string | null, kind = "phone") =>
  ({ id, name, series, kind, brand: "Apple", slug: name, releaseYear: null, usage: 0, colors: [] }) as DeviceModel;

describe("modelGroups", () => {
  it("range les téléphones par série, la plus récente d'abord, sans les PC", () => {
    const groups = modelGroups([
      m(5, "iPhone 9", "iPhone 9"),
      m(1, "iPhone 16", "iPhone 16"),
      m(2, "iPhone 16 Pro", "iPhone 16"),
      m(3, "Autre", null),
      m(4, "Dell", "XPS", "laptop"),
    ]);
    expect(groups.map((g) => [g.title, g.models.length])).toEqual([
      ["iPhone 16", 2],
      ["iPhone 9", 1],
      ["Apple, sans série", 1],
    ]);
  });

  it("garde les modèles cochables avec une API qui n'envoie pas encore les séries", () => {
    expect(modelGroups([m(1, "iPhone 16")])[0].models).toHaveLength(1);
  });
});

describe("withoutLostModels", () => {
  const of = (model: string, color: string) => ({ ...emptyVariant(), options: { Modèle: model, Couleur: color } });
  const models = [m(1, "iPhone 11"), m(2, "iPhone 11 Pro")];
  const before = [of("iPhone 11", "Noir"), of("iPhone 11", "Bleu"), of("iPhone 11 Pro", "Noir")];

  it("retire la compatibilité d'un modèle qui n'a plus aucune version", () => {
    expect(withoutLostModels([1, 2, 9], models, before, before.slice(0, 2))).toEqual([1, 9]);
  });

  it("garde un modèle qui a encore une version", () => {
    expect(withoutLostModels([1, 2], models, before, before.slice(1))).toEqual([1, 2]);
  });
});

describe("compatibleAfter", () => {
  it("suit les modèles cochés et décochés", () => {
    expect(compatibleAfter([9], [m(1, "iPhone 16")], "iPhone 16", true)).toEqual([9, 1]);
    expect(compatibleAfter([9, 1], [m(1, "iPhone 16")], "iPhone 16", true)).toEqual([9, 1]);
    expect(compatibleAfter([9, 1], [m(1, "iPhone 16")], "iPhone 16", false)).toEqual([9]);
  });

  it("ignore une valeur qui n'est pas dans le catalogue", () => {
    expect(compatibleAfter([9], [], "Vieux modèle", true)).toEqual([9]);
  });
});
