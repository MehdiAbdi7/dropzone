import { describe, expect, it } from "vitest";
import { emptyVariant, suggestSku } from "./productDraft";
import { namePrefix, skuPiece, uniqueSku, withSkus } from "./sku";

describe("skuPiece et namePrefix", () => {
  it("nettoie une valeur sans la confondre avec une voisine", () => {
    expect(skuPiece("Galaxy S25+")).toBe("GALAXYS25PLUS");
    expect(skuPiece("Écouteurs 1,5 m")).toBe("ECOUTEURS15M");
  });

  it("prend le début de chaque mot du nom", () => {
    expect(namePrefix("Coque antichoc transparente iPhone")).toBe("COQANTTRAIPH");
    expect(namePrefix("Coque antichoc renforcée iPhone")).toBe("COQANTRENIPH");
    expect(namePrefix("A")).toBe("ART");
  });
});

describe("uniqueSku", () => {
  it("numérote un doublon et reste sous 40 caractères", () => {
    expect(uniqueSku(["ABC", "NOIR"], [])).toBe("ABC-NOIR");
    expect(uniqueSku(["ABC", "NOIR"], ["ABC-NOIR", "ABC-NOIR-2"])).toBe("ABC-NOIR-3");
    expect(uniqueSku(["A".repeat(60)], ["A".repeat(36)])).toBe(`${"A".repeat(36)}-2`);
  });
});

describe("suggestSku", () => {
  const suggest = (name: string, key: string, value: string) =>
    suggestSku(name, { ...emptyVariant(), options: { [key]: value } }, 0);

  it("ne confond plus les modèles ni les couleurs qui commencent pareil", () => {
    const models = ["iPhone 16", "iPhone 16 Plus", "iPhone 16 Pro", "iPhone 16 Pro Max"];
    expect(new Set(models.map((model) => suggest("Coque transparente", "Modèle", model))).size).toBe(4);
    const colors = ["Titane bleu", "Titane blanc"];
    expect(new Set(colors.map((color) => suggest("iPhone 15 Pro", "Couleur", color))).size).toBe(2);
  });

  it("évite une référence déjà prise sur la fiche", () => {
    expect(suggestSku("Câble", emptyVariant(), 0, ["CABLE"])).toBe("CABLE-2");
  });
});

describe("withSkus", () => {
  it("remplit les références vides, garde les autres, sans toucher à l'entrée", () => {
    const input = [{ ...emptyVariant(), sku: "GARDE-1" }, emptyVariant(), emptyVariant()];
    expect(withSkus(input, "Câble Apple").map((variant) => variant.sku)).toEqual(["GARDE-1", "CABAPP", "CABAPP-2"]);
    expect(input[1].sku).toBe("");
  });
});
