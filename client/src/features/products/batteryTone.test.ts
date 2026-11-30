import { describe, expect, it } from "vitest";
import { BATTERY_FILL, batteryTone } from "./batteryTone";

// La couleur de la jauge de batterie (30/11).
describe("batteryTone", () => {
  it("vert foncé de 90 à 100 %", () => {
    expect(batteryTone(90)).toBe("deep-green");
    expect(batteryTone(95)).toBe("deep-green");
    expect(batteryTone(100)).toBe("deep-green");
  });

  it("vert de 80 à 89 %", () => {
    expect(batteryTone(80)).toBe("green");
    expect(batteryTone(85)).toBe("green");
    expect(batteryTone(89)).toBe("green");
  });

  it("jaune seulement sous 80 %", () => {
    expect(batteryTone(79)).toBe("yellow");
    expect(batteryTone(60)).toBe("yellow");
    expect(batteryTone(0)).toBe("yellow");
  });

  it("a une classe de remplissage pour chaque teinte", () => {
    expect(BATTERY_FILL["deep-green"]).toBe("bg-green-deep");
    expect(BATTERY_FILL.green).toBe("bg-green");
    expect(BATTERY_FILL.yellow).toBe("bg-yellow");
  });
});
