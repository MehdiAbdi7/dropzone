import { describe, expect, it } from "vitest";
import { matchesUsage, pickedUsages, runsFromTiers, usageGroups, usagesValue, usageLines, usagesOf } from "./usage";

describe("l'usage d'un PC", () => {
  it("se lit à plusieurs sur une même fiche", () => {
    expect(usagesOf("Gaming · 3D et architecture")).toEqual(["Gaming", "3D et architecture"]);
    expect(matchesUsage("Gaming · 3D et architecture", "3d-et-architecture")).toBe(true);
    expect(matchesUsage("Gaming", "bureautique")).toBe(false);
  });

  it("fait un bouton par usage porté, ceux de départ d'abord", () => {
    expect(usageGroups(["Musique · Gaming", "Développement", null]).map(({ slug, short }) => [slug, short])).toEqual([
      ["gaming", "Gaming"],
      ["developpement", "Développement"],
      ["musique", "Musique"],
    ]);
  });
});

describe("le texte d'un usage", () => {
  it("sépare chaque titre de son texte", () => {
    expect(usageLines("Pour qui : les étudiants\n\nSans titre")).toEqual([
      { title: "Pour qui", text: "les étudiants" },
      { title: null, text: "Sans titre" },
    ]);
  });
});

describe("la gamme dans un usage", () => {
  it("se lit, s'écrit et filtre", () => {
    const value = "Gaming : haut de gamme · Développement";
    expect(pickedUsages(value)).toEqual([{ label: "Gaming", tier: "haut" }, { label: "Développement", tier: null }]);
    expect(usagesValue(pickedUsages(value))).toBe(value);
    expect(matchesUsage(value, "gaming.haut")).toBe(true);
    expect(matchesUsage(value, "gaming.entree")).toBe(false);
    expect(matchesUsage(value, "gaming")).toBe(true);
  });
});

describe("le texte d'une variante", () => {
  it("vient de la gamme de chaque usage", () => {
    const list = [{ label: "Gaming", description: "Entrée de gamme : petits jeux.\nHaut de gamme : tout au maximum." }];
    expect(runsFromTiers("Gaming : haut de gamme · Développement", list)).toBe("Gaming : tout au maximum.");
  });
});
