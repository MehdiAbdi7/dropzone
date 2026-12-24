import { describe, expect, it } from "vitest";
import { defaultWarrantyMonths, warrantyLabel } from "./warranty";

describe("defaultWarrantyMonths : la garantie proposée par DropZone (même règle que l'API)", () => {
  it.each([
    ["phone", "new", 12],
    ["phone", "refurbished", 6],
    ["tablet", "new", 12],
    ["tablet", "refurbished", 6],
    ["watch", "refurbished", 6],
    ["laptop", "new", 3],
    ["laptop", "refurbished", 3],
    ["accessory", "new", null],
    ["audiovisual", "new", null],
  ] as const)("%s en %s : %s", (kind, condition, months) => {
    expect(defaultWarrantyMonths(kind, condition)).toBe(months);
  });
});

describe("warrantyLabel", () => {
  it("dit la garantie en mois", () => {
    expect(warrantyLabel(6)).toBe("Garantie 6 mois");
  });

  it("ne dit rien sans garantie (accessoire) ni pour une réponse en cache sans ce champ", () => {
    expect(warrantyLabel(null)).toBeNull();
    expect(warrantyLabel(undefined)).toBeNull();
  });
});
