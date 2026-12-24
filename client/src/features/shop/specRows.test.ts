import { describe, expect, it } from "vitest";
import type { ProductDetail, Variant } from "@/types/api";
import { groupRows, modelSpecs, unitRows, withoutRows } from "./specRows";

const variant = (patch: Partial<Variant>): Variant =>
  ({ reference: "A", options: { Couleur: "Titane noir", SIM: "Une SIM", Stockage: "256 Go" }, condition: "refurbished", stock: 1, ...patch }) as unknown as Variant;

describe("unitRows", () => {
  it("met chaque option sur sa ligne, sans la couleur, dans l'ordre des options", () => {
    expect(unitRows(variant({}))).toEqual([
      ["Stockage", "256 Go"],
      ["SIM", "Une SIM"],
      ["Référence", "A"],
    ]);
  });

  it("ajoute la boîte, la garantie, l'origine et la référence quand elles existent", () => {
    const rows = unitRows(variant({ withBox: true, warrantyMonths: 6, origin: "Europe", reference: "51057" }));
    expect(rows).toContainEqual(["Boîte", "Avec sa boîte d'origine"]);
    expect(rows).toContainEqual(["Garantie", "6 mois"]);
    expect(rows).toContainEqual(["Origine", "Europe"]);
    expect(rows).toContainEqual(["Référence", "51057"]);
  });

  it("n'affiche pas une boîte non précisée", () => {
    expect(unitRows(variant({ withBox: null })).map(([label]) => label)).not.toContain("Boîte");
  });

  it("n'invente aucune ligne pour ce qui manque", () => {
    const labels = unitRows(variant({ options: { Couleur: "Noir" } })).map(([label]) => label);
    expect(labels).toEqual(["Référence"]);
  });
});

describe("la mémoire vidéo", () => {
  it("se lit juste après la carte graphique, dans son bloc", () => {
    const groups = groupRows([["Carte graphique", "RTX 4060"], ["Stockage", "1 To"], ["Écran", "16 pouces"], ["Mémoire graphique", "8 Go"]]);
    expect(groups.map((group) => [group.title, group.rows.map(([label]) => label)])).toEqual([
      ["L'appareil", ["Carte graphique", "Mémoire vidéo (VRAM)", "Stockage"]],
      ["Fiche technique", ["Écran"]],
    ]);
  });

  it("garde sa place sans carte graphique, avec le même nom", () => {
    expect(groupRows([["Écran", "16 pouces"], ["Mémoire graphique", "8 Go"]])[0].rows).toEqual([["Écran", "16 pouces"], ["Mémoire vidéo (VRAM)", "8 Go"]]);
  });
});

describe("groupRows", () => {
  const camera = "Triple : principal 48 Mpx, ultra grand-angle 48 Mpx et téléobjectif 12 Mpx";
  const rows: [string, string][] = [
    ["Couleur", "Noir"],
    ["Stockage", "256 Go"],
    ["Cycle de charge", "77"],
    ["Garantie", "6 mois"],
    ["Écran", "6,9 pouces"],
    ["Appareil photo", camera],
  ];

  it("range les lignes en blocs : l'appareil, son état, la fiche technique", () => {
    expect(groupRows(rows).map((group) => [group.title, group.rows.map(([label]) => label)])).toEqual([
      ["L'appareil", ["Couleur", "Stockage"]],
      ["État et garantie", ["Cycle de charge", "Garantie"]],
      ["Fiche technique", ["Écran", "Appareil photo"]],
    ]);
  });

  it("saute un bloc vide", () => {
    expect(groupRows([["Écran", "6 pouces"]]).map((group) => group.title)).toEqual(["Fiche technique"]);
  });
});

describe("modelSpecs", () => {
  const product = {
    specs: { Puce: "A17 Pro", Écran: "6,7 pouces" },
    variants: [variant({ condition: "new", options: { Couleur: "Noir", RAM: "8 Go", Stockage: "256 Go" } })],
  } as unknown as ProductDetail;

  it("range les caractéristiques dans l'ordre voulu", () => {
    expect(modelSpecs({ ...product, variants: [] }, false).map(([label]) => label)).toEqual(["Écran", "Puce"]);
  });

  it("ajoute les options sans choix du neuf (une seule RAM)", () => {
    expect(modelSpecs(product).map(([label]) => label)).toContain("RAM");
    expect(modelSpecs(product, false).map(([label]) => label)).not.toContain("RAM");
  });
});

describe("withoutRows", () => {
  it("retire des caractéristiques ce que l'appareil dit déjà", () => {
    expect(withoutRows([["RAM", "8 Go"], ["Puce", "A17"]], [["RAM", "12 Go"]])).toEqual([["Puce", "A17"]]);
  });
});
