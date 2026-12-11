import { describe, expect, it } from "vitest";
import { emptyVariant } from "../products/productDraft";
import { addValue, applyAll, axesOf, fillEmpty, isBlank, removeValue, valuesOf, withPhones } from "./accessoryVersions";

const start = () => [emptyVariant("new", "accessory")];
// Une version déjà en ligne : elle a son identifiant, sa référence, son prix et son stock.
const savedVariant = () => ({
  ...emptyVariant(),
  id: 7,
  reference: "OLD-1",
  price: "4500",
  stock: "3",
  options: { Modèle: "Vieux modèle" },
});

describe("isBlank, valuesOf, axesOf", () => {
  it("lit les choix déjà faits, dans l'ordre d'apparition", () => {
    const list = addValue(addValue(start(), "Modèle", "iPhone 17"), "Modèle", "iPhone 16");
    expect(valuesOf(list, "Modèle")).toEqual(["iPhone 17", "iPhone 16"]);
    expect(axesOf(addValue(list, "Couleur", "Noir"))).toEqual(["Modèle", "Couleur"]);
    expect(isBlank(start()[0])).toBe(true);
    expect(isBlank(savedVariant())).toBe(false);
    expect(isBlank({ ...emptyVariant(), price: "100" })).toBe(false);
  });
});

describe("addValue", () => {
  it("génère toutes les combinaisons, sans la variante vide du départ", () => {
    let list = addValue(addValue(start(), "Modèle", "iPhone 16"), "Modèle", "iPhone 17");
    expect(list.map((v) => v.options)).toEqual([{ Modèle: "iPhone 16" }, { Modèle: "iPhone 17" }]);
    list = addValue(addValue(list, "Couleur", "Noir"), "Couleur", "Bleu");
    expect(list).toHaveLength(4);
    expect(new Set(list.map((v) => v.key)).size).toBe(4);
    expect(addValue(list, "Couleur", "Bleu")).toBe(list);
  });

  it("garde les versions en ligne, même avec une valeur hors liste", () => {
    const saved = savedVariant();
    const next = addValue([saved], "Modèle", "iPhone 16");
    expect(next[0]).toEqual(saved);
    expect(next[1]).toMatchObject({ reference: "", price: "4500", options: { Modèle: "iPhone 16" } });
    expect(next[1].id).toBeUndefined();
  });

  it("n'invente jamais de stock : une version neuve a le sien à saisir", () => {
    expect(addValue([savedVariant()], "Modèle", "iPhone 16")[1].stock).toBe("");
  });

  it("ne recrée pas une combinaison retirée à la main", () => {
    const partial = addValue(addValue(addValue(start(), "Puissance", "20 W"), "Puissance", "65 W"), "Câble", "USB-C");
    const trimmed = addValue(partial, "Câble", "Lightning").filter(
      (v) => !(v.options.Puissance === "65 W" && v.options.Câble === "Lightning"),
    );
    const wider = addValue(trimmed, "Puissance", "100 W");
    expect(wider.some((v) => v.options.Puissance === "65 W" && v.options.Câble === "Lightning")).toBe(false);
    expect(wider).toHaveLength(5);
  });
});

describe("addValue et les téléphones d'une version", () => {
  it("les copie quand la taille ne change pas, jamais vers une autre taille", () => {
    const glass = { ...emptyVariant(), options: { "Taille de l'écran": "6,1\"" }, compatibleModelIds: [1, 2] };
    expect(addValue([{ ...glass, options: { ...glass.options, Couleur: "Noir" } }], "Couleur", "Bleu")[1].compatibleModelIds).toEqual([1, 2]);
    expect(addValue([glass], "Taille de l'écran", "6,7\"")[1].compatibleModelIds).toEqual([]);
  });
});

describe("withPhones", () => {
  it("donne les téléphones d'une taille à ses seules versions qui n'en ont pas", () => {
    const of = (size: string, ids: number[]) => ({ ...emptyVariant(), options: { "Taille de l'écran": size }, compatibleModelIds: ids });
    const next = withPhones([of("6,1", []), of("6,1", [9]), of("6,7", [])], "6,1", [1, 2]);
    expect(next.map((v) => v.compatibleModelIds)).toEqual([[1, 2], [9], []]);
  });
});

describe("removeValue", () => {
  it("compte les versions en ligne retirées", () => {
    const saved = savedVariant();
    const next = addValue([saved], "Modèle", "iPhone 16");
    expect(removeValue([saved, next[1]], "Modèle", "Vieux modèle")).toMatchObject({ savedRemoved: 1 });
    expect(removeValue(next, "Modèle", "iPhone 16")).toMatchObject({ savedRemoved: 0, variants: [saved] });
  });

  it("retire seulement le choix quand c'était sa dernière valeur", () => {
    const { variants, savedRemoved } = removeValue([savedVariant()], "Modèle", "Vieux modèle");
    expect(variants[0]).toMatchObject({ id: 7, options: {} });
    expect(savedRemoved).toBe(0);
  });
});

describe("fillEmpty et applyAll", () => {
  it("remplit les champs vides", () => {
    expect(fillEmpty([savedVariant(), emptyVariant()], { price: "2500" }).map((v) => v.price)).toEqual(["4500", "2500"]);
  });

  it("applique à toutes, sans effacer avec une valeur vide", () => {
    const next = applyAll([savedVariant(), emptyVariant()], { price: "2500", stock: "" });
    expect(next.map((v) => [v.price, v.stock])).toEqual([
      ["2500", "3"],
      ["2500", ""],
    ]);
  });
});
