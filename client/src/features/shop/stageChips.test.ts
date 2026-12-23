import { describe, expect, it } from "vitest";
import { phoneChips } from "./stageChips";

describe("phoneChips", () => {
  it("garde les noms complets quand ils tiennent sur la ligne", () => {
    const models = ["iPhone 16e", "iPhone 16", "iPhone 16 Plus", "iPhone 16 Pro", "iPhone 16 Pro Max"];
    expect(phoneChips("iPhone 16", models).chips).toEqual(models);
  });

  it("montre six noms au plus et compte le reste", () => {
    const models = Array.from({ length: 11 }, (_, index) => `Galaxy A${index + 14}`);
    expect(phoneChips("Galaxy A", models).chips).toEqual([...models.slice(0, 6), "+ 5"]);
  });

  it("retire le nom de la série quand les noms complets sont trop longs", () => {
    const models = Array.from({ length: 5 }, (_, index) => `EliteBook 84${index} G10`);
    expect(phoneChips("EliteBook", models).chips).toEqual(["840 G10", "841 G10", "842 G10", "843 G10", "844 G10"]);
  });

  it("en montre moins quand les noms restent trop longs, sans en perdre", () => {
    const models = Array.from({ length: 18 }, (_, index) => `ThinkPad X1 Carbon Gen ${index + 1}`);
    const { chips, width } = phoneChips("ThinkPad", models);
    expect(width).toBeLessThanOrEqual(42);
    expect(chips.at(-1)).toBe(`+ ${18 - (chips.length - 1)}`);
  });
});
