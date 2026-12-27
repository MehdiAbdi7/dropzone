import { describe, expect, it } from "vitest";
import { batteryText } from "./battery";

describe("batteryText", () => {
  it("écrit une valeur exacte ou une fourchette", () => {
    expect(batteryText(87)).toBe("87 %");
    expect(batteryText(86, null)).toBe("86 %");
    expect(batteryText(86, 94)).toBe("86 à 94 %");
  });
});
