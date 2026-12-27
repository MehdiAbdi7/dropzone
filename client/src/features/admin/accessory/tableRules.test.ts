import { describe, expect, it } from "vitest";
import { emptyVariant } from "../products/productDraft";
import { fillRows, setRow, setStock, shared, tableRows } from "./tableRules";

const version = (model: string, color: string, price = "") => ({ ...emptyVariant("new", "accessory"), options: { Modèle: model, Couleur: color }, price });
const list = [version("iPhone 16", "Noir", "900"), version("iPhone 16", "Bleu", "900"), version("iPhone 18 Pro Max", "Noir")];

describe("le tableau des versions", () => {
  it("fait une ligne par téléphone", () => {
    expect(tableRows(list).map((row) => [row.label, row.variants.length])).toEqual([["iPhone 16", 2], ["iPhone 18 Pro Max", 1]]);
  });

  it("donne un prix à une ligne sans toucher aux autres", () => {
    const [row, other] = tableRows(setRow(list, tableRows(list)[1]!.key, { price: "1800" }));
    expect(shared(row!, "price")).toBe("900");
    expect(shared(other!, "price")).toBe("1800");
  });

  it("crée la case qui manquait avec le prix de sa ligne", () => {
    const key = tableRows(list)[1]!.key;
    const made = setStock(list, key, "Bleu", "4")[3]!;
    expect(made).toMatchObject({ options: { Modèle: "iPhone 18 Pro Max", Couleur: "Bleu" }, stock: "4", price: "" });
  });

  it("remplit les lignes montrées avec ce qui est tapé seulement", () => {
    const filled = fillRows(list, [tableRows(list)[0]!.key], { stock: "3", price: "" });
    expect(filled.map((variant) => [variant.stock, variant.price])).toEqual([["3", "900"], ["3", "900"], ["", ""]]);
  });
});
