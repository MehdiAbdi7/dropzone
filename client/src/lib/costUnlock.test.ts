import { describe, expect, it } from "vitest";
import { keepUnlock, unlockToken } from "./costUnlock";

describe("le laissez-passer des prix d'achat", () => {
  it("sert moins de dix minutes, puis s'oublie", () => {
    keepUnlock("jeton", 0);
    expect(unlockToken(9 * 60_000)).toBe("jeton");
    expect(unlockToken(10 * 60_000)).toBeNull();
  });
});
