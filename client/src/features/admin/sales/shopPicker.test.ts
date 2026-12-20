import { describe, expect, it } from "vitest";
import { hitsOfModel, type VariantHit } from "./ticket";
import { makeHit } from "./variantHit.fixture";

const hit = (reference: string, productName: string): VariantHit => makeHit({ reference, productName, options: {}, price: 1000, stock: 1 });

// La recherche par mots de l'API renvoie aussi « iPhone 15 Pro Max » quand on cherche « iPhone 15 Pro » :
// le parcours par modèle ne doit montrer que les variantes du modèle choisi.
describe("hitsOfModel", () => {
  const hits = [hit("A", "iPhone 15 Pro"), hit("B", "iPhone 15 Pro Max"), hit("C", "iphone 15 pro")];

  it("ne garde que les variantes du modèle, sans tenir compte de la casse", () => {
    expect(hitsOfModel(hits, "iPhone 15 Pro").map((item) => item.reference)).toEqual(["A", "C"]);
  });
  it("montre tout ce qui a été trouvé si aucun nom ne correspond exactement", () => {
    expect(hitsOfModel(hits, "iPhone 15 Pro (2023)")).toEqual(hits);
  });
  // Le bogue du 20/12 : l'iPhone 17 n'avait aucune occasion, la recherche « iPhone 17 » ne rendait que celles de l'iPhone 17 Pro
  // et du Pro Max, et le parcours les montrait sous l'iPhone 17.
  it("ne montre jamais un modèle voisin quand le modèle choisi n'a rien", () => {
    const neighbours = [hit("P", "iPhone 17 Pro"), hit("Q", "iPhone 17 Pro Max")];
    expect(hitsOfModel(neighbours, "iPhone 17")).toEqual([]);
  });
});
