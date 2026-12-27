import { describe, expect, it } from "vitest";
import { lotProblems, lotVariants } from "./lot";
import { emptyVariant } from "./productDraft";

const template = () => ({ ...emptyVariant("refurbished", "phone"), price: "95000", options: { Stockage: "128 Go" } });

describe("lotVariants", () => {
  it("crée une variante par couleur comptée, avec sa quantité et la même fiche", () => {
    const made = lotVariants(template(), { Rose: 100, Noir: 50, Blanc: 0 });
    expect(made.map((variant) => [variant.options.Couleur, variant.stock, variant.options.Stockage, variant.price])).toEqual([
      ["Rose", "100", "128 Go", "95000"],
      ["Noir", "50", "128 Go", "95000"],
    ]);
    expect(new Set(made.map((variant) => variant.key)).size).toBe(2);
    expect(made.every((variant) => variant.id === undefined && variant.reference === "")).toBe(true);
  });

  it("sans couleur (clé vide), crée une seule variante sans option Couleur", () => {
    const [variant] = lotVariants(template(), { "": 4 });
    expect(variant.stock).toBe("4");
    expect(variant.options).toEqual({ Stockage: "128 Go" });
  });
});

describe("lotProblems", () => {
  it("dit ce qui manque", () => {
    const empty = { ...emptyVariant("refurbished", "phone"), withBox: null, replacedParts: ["Écran"] };
    expect(lotProblems(empty, {})).toEqual(["Mets un nombre sur une couleur", "Il manque le prix de vente", "Dis si les appareils ont leur boîte", "Dis si chaque pièce changée est d'origine ou compatible"]);
  });

  it("refuse une fourchette de batterie à l'envers ou hors de 1 à 100", () => {
    expect(lotProblems({ ...template(), batteryHealth: "94", batteryHealthMax: "86" }, { Noir: 1 })).toEqual(["La batterie va du plus petit au plus grand, entre 1 et 100 %"]);
    expect(lotProblems({ ...template(), batteryHealth: "86", batteryHealthMax: "94" }, { Noir: 1 })).toEqual([]);
  });
});

describe("la carte graphique d'un PC portable (27/12)", () => {
  const pc = { ...emptyVariant("new", "laptop"), price: "150000" };

  it("est demandée à l'ajout", () => {
    expect(lotProblems(pc, { Argent: 1 }, "laptop")).toEqual(["Il manque la carte graphique"]);
    expect(lotProblems({ ...pc, options: { "Carte graphique": "Intel Iris Xe" } }, { Argent: 1 }, "laptop")).toEqual([]);
  });

  it("ne concerne pas un téléphone", () => {
    expect(lotProblems(pc, { Argent: 1 }, "phone")).toEqual([]);
  });
});
