import { describe, expect, it } from "vitest";
import { emptyTradeIn } from "@/features/admin/exchange/exchange";
import { tradeInRows } from "./tradeInRows";

describe("le récapitulatif d'une reprise", () => {
  it("ne montre que ce qui est rempli", () => {
    const draft = emptyTradeIn();
    // Une reprise neuve a déjà ses valeurs par défaut (boîte, garantie).
    expect(tradeInRows(draft).map((row) => row.label)).not.toContain("Prix de reprise");
    draft.variant.options = { Couleur: "Noir", Stockage: "128 Go" };
    draft.variant.defects = ["Rayures"];
    draft.price = "20000";
    expect(tradeInRows(draft).map((row) => row.label)).toEqual(["Couleur", "Stockage", "Défauts", "Boîte", "Garantie", "Prix de reprise"]);
  });
});
