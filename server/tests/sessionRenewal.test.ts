import { describe, expect, it } from "vitest";
import { renewalSeconds } from "../src/modules/auth/token.js";

// La session de l'écran du magasin (13/12) : elle se prolonge, mais jamais sans fin.
const DAY = 24 * 60 * 60;
const start = 1_800_000_000;

describe("renewalSeconds", () => {
  it("ne renouvelle pas un jeton de moins d'un jour", () => {
    expect(renewalSeconds({ since: start, issuedAt: start }, start + DAY - 1)).toBeNull();
  });

  it("repart pour sept jours ensuite", () => {
    expect(renewalSeconds({ since: start, issuedAt: start }, start + 2 * DAY)).toBe(7 * DAY);
  });

  it("ne dépasse jamais trente jours depuis la connexion", () => {
    expect(renewalSeconds({ since: start, issuedAt: start + 25 * DAY }, start + 27 * DAY)).toBe(3 * DAY);
    expect(renewalSeconds({ since: start, issuedAt: start + 28 * DAY }, start + 30 * DAY)).toBeNull();
  });
});
