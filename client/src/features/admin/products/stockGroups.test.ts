import { describe, expect, it } from "vitest";
import { stockGroups, type StockLine } from "./stockGroups";

const line = (id: number, condition: StockLine["condition"], Couleur: string, Stockage: string, stock = 1): StockLine => ({
  id,
  condition,
  options: { Couleur, Stockage },
  price: 1000,
  stock,
});

describe("le détail du stock", () => {
  it("range le neuf avant l'occasion, les couleurs de A à Z, les stockages du plus petit au plus grand", () => {
    const groups = stockGroups([
      line(1, "refurbished", "Noir", "256 Go"),
      line(2, "new", "Noir", "1 To"),
      line(3, "new", "Argent", "256 Go", 2),
      line(4, "new", "Noir", "512 Go"),
      line(5, "new", "Bleu", "128 Go", 0),
    ]);

    expect(groups.map((group) => [group.condition, group.total])).toEqual([
      ["new", 4],
      ["refurbished", 1],
    ]);
    expect(groups[0]?.colors.map((entry) => [entry.color, entry.lines.map((item) => item.id)])).toEqual([
      ["Argent", [3]],
      ["Noir", [4, 2]],
    ]);
  });

  it("garde les ruptures quand on le demande, pour les réapprovisionner", () => {
    const groups = stockGroups([line(5, "new", "Bleu", "128 Go", 0)], { empty: true });
    expect(groups[0]?.total).toBe(0);
    expect(groups[0]?.colors[0]?.lines.map((item) => item.id)).toEqual([5]);
  });
});
