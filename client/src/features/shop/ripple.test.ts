import { describe, expect, it } from "vitest";
import { coverScale } from "./ripple";

describe("coverScale", () => {
  it("montre toute l'image quand les formes sont les mêmes", () => {
    expect(coverScale(16 / 9, 16 / 9)).toEqual([1, 1]);
  });
  it("coupe les côtés d'une image trop large", () => {
    expect(coverScale(1, 2)).toEqual([0.5, 1]);
  });
  it("coupe le haut et le bas d'une image trop haute", () => {
    expect(coverScale(2, 1)).toEqual([1, 0.5]);
  });
});
