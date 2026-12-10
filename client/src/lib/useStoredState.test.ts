import { describe, expect, it } from "vitest";
import { decodeDraft, encodeDraft } from "./useStoredState";

describe("la saisie gardée", () => {
  it("revient telle quelle, un prix vide (NaN) compris", () => {
    const value = { unitPrice: Number.NaN, quantity: 2, name: "S23", nothing: null };
    const back = decodeDraft<typeof value>(encodeDraft(value));
    expect(back).toEqual(value);
    expect(Number.isNaN(back?.unitPrice)).toBe(true);
  });

  it("ignore un texte illisible ou absent", () => {
    expect(decodeDraft("{pas du json")).toBeUndefined();
    expect(decodeDraft(null)).toBeUndefined();
  });
});
