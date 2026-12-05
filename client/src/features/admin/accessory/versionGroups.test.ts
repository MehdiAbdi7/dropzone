import { describe, expect, it } from "vitest";
import type { DeviceModel } from "../api/catalogApi";
import { emptyVariant, type VariantDraft } from "../products/productDraft";
import { axisSummary, groupAxis, groupSummary, mergeSubset, modelSections, versionGroups } from "./versionGroups";

const v = (options: Record<string, string>, more: Partial<VariantDraft> = {}): VariantDraft => ({
  ...emptyVariant("new", "accessory"),
  options,
  ...more,
});
// L'espace des milliers dépend de la machine : les attentes l'écrivent comme formatPrice.
const spaces = (text: string) => text.replace(/\s/g, " ");

describe("groupAxis, versionGroups", () => {
  it("groupe par le premier choix quand deux choix ont plusieurs valeurs", () => {
    const list = [
      v({ Couleur: "Noir", Modèle: "iPhone 16" }),
      v({ Couleur: "Bleu", Modèle: "iPhone 16" }),
      v({ Couleur: "Noir", Modèle: "iPhone 15" }),
    ];
    expect(groupAxis(list)).toBe("Modèle");
    expect(versionGroups(list, "Modèle").map((g) => [g.value, g.variants.length])).toEqual([
      ["iPhone 16", 2],
      ["iPhone 15", 1],
    ]);
  });

  it("ne groupe pas quand un seul choix a plusieurs valeurs", () => {
    expect(groupAxis([v({ Modèle: "iPhone 16", Couleur: "Noir" }), v({ Modèle: "iPhone 16", Couleur: "Bleu" })])).toBeNull();
    expect(groupAxis([v({})])).toBeNull();
  });

  it("garde à part les versions sans valeur pour le choix qui groupe", () => {
    const list = [v({ Modèle: "iPhone 16" }), v({ Couleur: "Noir" })];
    expect(versionGroups(list, "Modèle").map((g) => g.value)).toEqual(["iPhone 16", "Sans modèle"]);
  });
});

describe("groupSummary", () => {
  it("dit ce qui reste à compléter", () => {
    const summary = groupSummary([v({}, { price: "100", stock: "2" }), v({}, { price: "100" }), v({})]);
    expect(summary).toEqual({ text: "3 versions · 2 à compléter", todo: true });
  });

  it("donne le prix commun ou l'écart, et le stock total", () => {
    const same = groupSummary([v({}, { price: "2500", stock: "2" }), v({}, { price: "2500", stock: "4" })]);
    expect(spaces(same.text)).toBe("2 versions · 2 500 DA · stock 6");
    expect(same.todo).toBe(false);
    const apart = groupSummary([v({}, { price: "3000", stock: "0" }), v({}, { price: "2500", stock: "1" })]);
    expect(spaces(apart.text)).toBe("2 versions · 2 500 DA à 3 000 DA · stock 1");
  });
});

describe("mergeSubset", () => {
  it("remplace les versions modifiées et retire celles qui ont disparu, sans toucher aux autres", () => {
    const [a, b, c] = [v({ Couleur: "A" }), v({ Couleur: "B" }), v({ Couleur: "C" })];
    const next = mergeSubset([a, b, c], [a, b], [{ ...b, price: "9" }]);
    expect(next.map((one) => [one.options.Couleur, one.price])).toEqual([
      ["B", "9"],
      ["C", ""],
    ]);
  });
});

describe("axisSummary", () => {
  it("nomme jusqu'à trois valeurs, puis les compte", () => {
    expect(axisSummary([])).toBe("Aucune valeur cochée");
    expect(axisSummary(["Noir", "Bleu"])).toBe("Noir, Bleu");
    expect(axisSummary(["1", "2", "3", "4"])).toBe("4 cochés");
  });
});

describe("modelSections", () => {
  const m = (id: number, name: string, series: string) =>
    ({ id, name, series, kind: "phone", brand: "Apple" }) as DeviceModel;

  it("compte les cochés par série et range à part ce qui n'est plus au catalogue", () => {
    const sections = modelSections([m(1, "iPhone 16", "iPhone 16"), m(2, "iPhone 16 Pro", "iPhone 16")], ["iPhone 16", "Vieux"]);
    expect(sections).toEqual([
      { title: "iPhone 16", names: ["iPhone 16", "iPhone 16 Pro"], checked: 1 },
      { title: "Hors catalogue", names: ["Vieux"], checked: 1 },
    ]);
  });
});
