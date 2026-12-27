import { describe, expect, it } from "vitest";
import { emptyDraft, emptyVariant } from "../products/productDraft";
import { accessoryProblems, TEMPLATES, templateFor, versionLabel } from "./accessoryRules";

describe("templateFor", () => {
  it("devine le modèle d'après le nom du type", () => {
    expect(templateFor("Coques", "")).toBe("case");
    expect(templateFor("Incassable Écran", "")).toBe("glass");
    expect(templateFor("Chargeurs", "")).toBe("charger");
    expect(templateFor("Ècouteurs sans fil", "Air Pods 5")).toBe("other");
  });

  it("fait passer le nom du produit avant le type", () => {
    expect(templateFor("Chargeurs", "Pack chargeur Anker")).toBe("pack");
    expect(templateFor("Chargeurs", "Câble Apple USB-C")).toBe("cable");
    expect(TEMPLATES.case.axes).toEqual(["Modèle", "Couleur"]);
  });
});

describe("versionLabel", () => {
  it("range les choix dans l'ordre de la boutique", () => {
    expect(versionLabel({ Couleur: "Noir", Modèle: "iPhone 16" })).toBe("iPhone 16, Noir");
    expect(versionLabel({})).toBe("Version unique");
  });
});

describe("accessoryProblems", () => {
  const version = (reference = "") => ({ ...emptyVariant(), reference, price: "1", stock: "0" });
  const ok = { ...emptyDraft(), name: "Coque", description: "Texte", variants: [version()] };

  it("ne dit rien d'une fiche complète", () => {
    expect(accessoryProblems(ok)).toEqual([]);
  });

  it("dit ce qui manque", () => {
    expect(accessoryProblems({ ...ok, name: " ", description: "" })).toEqual(["le nom"]);
    expect(accessoryProblems({ ...ok, variants: [emptyVariant(), emptyVariant()] })).toEqual([
      "le prix de 2 versions",
    ]);
    // Un nombre laissé vide vaut zéro ; un prix à zéro n'est pas un prix.
    expect(accessoryProblems({ ...ok, variants: [{ ...version(), price: "0", stock: "" }] })).toEqual(["le prix de 1 version"]);
    expect(accessoryProblems({ ...ok, variants: [{ ...emptyVariant(), stock: "1" }] })).toEqual(["le prix de 1 version"]);
  });

  it("limite à 120 versions", () => {
    const many = Array.from({ length: 121 }, () => version());
    expect(accessoryProblems({ ...ok, variants: many })).toContain("121 versions : 120 au plus");
  });

  it("signale une référence tapée à la main que l'API refuserait", () => {
    expect(accessoryProblems({ ...ok, variants: [version("ABC-1"), version("abc-1")] })).toEqual([
      "une référence en double",
    ]);
    expect(accessoryProblems({ ...ok, variants: [version("A B")] })).toEqual([
      "une référence à corriger (3 à 40 lettres, chiffres ou tirets)",
    ]);
  });
});
