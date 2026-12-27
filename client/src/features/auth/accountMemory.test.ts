import { describe, expect, it } from "vitest";
import { forgetAccount, hasAccountHere, rememberAccount } from "./accountMemory";

// Sans navigateur, ni localStorage ni document : le cas d'un stockage refusé. Rien ne doit planter.
describe("accountMemory sans navigateur", () => {
  it("ne plante pas et ne prétend pas qu'un compte est connecté", () => {
    expect(() => rememberAccount({ role: "store_manager", email: "a@b.dz", theme: "light" })).not.toThrow();
    expect(() => forgetAccount()).not.toThrow();
    expect(hasAccountHere()).toBe(false);
  });
});
