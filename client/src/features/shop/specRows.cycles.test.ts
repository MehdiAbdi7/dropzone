import { describe, expect, it } from "vitest";
import { chargeCycles } from "./specRows";

describe("chargeCycles", () => {
  it("reconnaît un nombre de cycles seul", () => {
    expect(chargeCycles("62 cycles")).toBe("62");
    expect(chargeCycles(" 1 cycle ")).toBe("1");
  });

  it("laisse les autres détails en phrase", () => {
    expect(chargeCycles("Comme neuf, 62 cycles")).toBeNull();
    expect(chargeCycles("62")).toBeNull();
    expect(chargeCycles(null)).toBeNull();
  });
});
