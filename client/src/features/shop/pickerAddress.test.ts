import { describe, expect, it } from "vitest";
import { pickerSearch } from "./pickerAddress";

describe("pickerSearch : l'adresse d'un accessoire suit le choix", () => {
  it("écrit la référence de la variante choisie", () => {
    expect(pickerSearch("", { reference: "ACC0002", options: { Couleur: "Noir" } })).toBe("variante=ACC0002");
  });

  it("retire les anciens choix de l'adresse, et garde le reste", () => {
    expect(pickerSearch("Couleur=Blanc&src=story&variante=ACC0001", { reference: "ACC0002", options: { Couleur: "Noir" } })).toBe("src=story&variante=ACC0002");
  });
});
