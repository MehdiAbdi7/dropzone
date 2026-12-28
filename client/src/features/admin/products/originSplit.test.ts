import { describe, expect, it } from "vitest";
import { splitLabel, splitTotal, withCountries, withCountryCount } from "./originSplit";

describe("la répartition d'un lot par pays", () => {
  it("garde le total quand on ajoute puis retire un pays", () => {
    const europe = withCountries([], ["Europe"], 6);
    expect(europe).toEqual([{ origin: "Europe", quantity: 6 }]);
    const two = withCountries(europe, ["Europe", "Canada"], 6);
    expect(two).toEqual([{ origin: "Europe", quantity: 5 }, { origin: "Canada", quantity: 1 }]);
    expect(withCountries(two, ["Canada"], 6)).toEqual([{ origin: "Canada", quantity: 6 }]);
  });

  it("ne dépasse jamais le nombre d'appareils de la couleur", () => {
    const one = withCountries(withCountries([], ["Europe"], 1), ["Europe", "Canada"], 1);
    expect(one).toEqual([{ origin: "Europe", quantity: 1 }]);
    expect(splitTotal(withCountries([{ origin: "Europe", quantity: 4 }], ["Europe", "Canada"], 6))).toBe(5);
  });

  it("change la quantité d'un pays, et le retire à zéro", () => {
    const two = [{ origin: "Europe", quantity: 4 }, { origin: "Canada", quantity: 1 }];
    expect(withCountryCount(two, "Canada", 2)[1]).toEqual({ origin: "Canada", quantity: 2 });
    expect(withCountryCount(two, "Canada", 0)).toEqual([{ origin: "Europe", quantity: 4 }]);
    expect(splitLabel(two)).toBe("Europe 4, Canada 1");
  });
});
