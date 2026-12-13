import { describe, expect, it } from "vitest";
import { decodeDraft, encodeDraft } from "./useStoredState";

// Le ticket du comptoir reste sur l'appareil (13/12) : jamais avec le prix d'achat venu du serveur.
describe("la saisie gardée sur l'appareil", () => {
  it("ne garde pas le prix d'achat d'un appareil", () => {
    const kept = decodeDraft<{ lines: { hit: object }[] }>(encodeDraft({ lines: [{ hit: { price: 2000, purchasePrice: 1500 } }] }));
    expect(kept?.lines[0].hit).toEqual({ price: 2000 });
  });

  it("garde ce qui est tapé dans un formulaire", () => {
    expect(decodeDraft(encodeDraft({ purchasePrice: "1500" }))).toEqual({ purchasePrice: "1500" });
  });
});
