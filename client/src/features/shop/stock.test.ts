import { describe, expect, it } from "vitest";
import type { Options, Variant } from "@/types/api";
import {
  fixedOptions,
  initialSelection,
  optionChoices,
  optionKeys,
  pickerKeys,
  requestedSelection,
  selectOption,
  withOriginOption,
} from "./stock";

const variant = (
  options: Options,
  stock: number,
  price = 335000,
  condition: Variant["condition"] = "new",
): Variant => ({
  reference: `${options.Couleur ?? "X"}-${options.Stockage ?? "X"}-${price}-${condition}`,
  options,
  price,
  stock,
  condition,
  grade: condition === "new" ? null : 9,
  batteryHealth: condition === "new" ? null : 95,
  replacedParts: [],
  compatibleParts: [],
  defects: [],
  limitations: [],
  withBox: condition === "new" ? null : false,
  details: null,
  gifts: [],
});

// L'exemple de Mehdi : 3 Burgundy (2 en 256 Go, 1 en 512 Go), 1 Noir, 1 Argent, Glacier épuisé.
const iphone18ProMax = [
  variant({ Stockage: "256 Go", Couleur: "Burgundy" }, 2),
  variant({ Stockage: "512 Go", Couleur: "Burgundy" }, 1, 385000),
  variant({ Stockage: "256 Go", Couleur: "Noir" }, 1),
  variant({ Stockage: "512 Go", Couleur: "Argent" }, 1, 385000),
  variant({ Stockage: "256 Go", Couleur: "Glacier" }, 0),
];
const keys = ["Couleur", "Stockage"];
const valuesOf = (choices: ReturnType<typeof optionChoices>, key: string) =>
  choices.find((choice) => choice.key === key)?.values;

describe("optionKeys", () => {
  it("met la couleur avant le stockage pour un téléphone", () => {
    expect(optionKeys(iphone18ProMax, "phone")).toEqual([
      "Couleur",
      "Stockage",
    ]);
  });

  it("ne renvoie rien pour un produit sans options", () => {
    expect(optionKeys([variant({}, 4, 2500)], "accessory")).toEqual([]);
  });
});

describe("optionChoices", () => {
  it("compte le stock de chaque couleur, épuisées comprises", () => {
    expect(
      valuesOf(optionChoices(iphone18ProMax, keys, {}), "Couleur"),
    ).toEqual([
      { value: "Burgundy", stock: 3 },
      { value: "Noir", stock: 1 },
      { value: "Argent", stock: 1 },
      { value: "Glacier", stock: 0 },
    ]);
  });

  it("compte le stockage dans la couleur choisie", () => {
    expect(
      valuesOf(
        optionChoices(iphone18ProMax, keys, { Couleur: "Burgundy" }),
        "Stockage",
      ),
    ).toEqual([
      { value: "256 Go", stock: 2 },
      { value: "512 Go", stock: 1 },
    ]);
    expect(
      valuesOf(
        optionChoices(iphone18ProMax, keys, { Couleur: "Noir" }),
        "Stockage",
      ),
    ).toEqual([
      { value: "256 Go", stock: 1 },
      { value: "512 Go", stock: 0 },
    ]);
  });
});

describe("initialSelection et selectOption", () => {
  it("part de la variante en stock la moins chère", () => {
    expect(initialSelection(iphone18ProMax, keys)).toEqual({
      Couleur: "Burgundy",
      Stockage: "256 Go",
    });
  });

  it("passe au premier stockage disponible quand la nouvelle couleur n'a pas le stockage choisi", () => {
    expect(
      selectOption(
        iphone18ProMax,
        keys,
        { Couleur: "Burgundy", Stockage: "512 Go" },
        "Couleur",
        "Noir",
      ),
    ).toEqual({ Couleur: "Noir", Stockage: "256 Go" });
  });

  it("garde le stockage choisi quand il existe dans la nouvelle couleur", () => {
    expect(
      selectOption(
        iphone18ProMax,
        keys,
        { Couleur: "Noir", Stockage: "256 Go" },
        "Couleur",
        "Burgundy",
      ),
    ).toEqual({ Couleur: "Burgundy", Stockage: "256 Go" });
  });

  it("ne choisit rien pour un produit sans options", () => {
    expect(initialSelection([variant({}, 4, 2500)], [])).toEqual({});
  });
});

// L'étape Couleur (05/11) : la couleur est déjà choisie, la page Neuf ne la redemande pas.
describe("optionKeys sans la couleur choisie", () => {
  it("retire la clé exclue", () => {
    expect(optionKeys(iphone18ProMax, "phone", "Couleur")).toEqual([
      "Stockage",
    ]);
  });
});

describe("withOriginOption", () => {
  const europe = { ...variant({ Stockage: "256 Go", Couleur: "Noir" }, 2), origin: "Europe" };
  const japon = { ...variant({ Stockage: "256 Go", Couleur: "Noir" }, 1, 320000), origin: "Japon" };

  it("fait de l'origine un choix quand deux neufs identiques viennent de deux pays", () => {
    const pickable = withOriginOption([europe, japon]);
    const withOrigin = ["Couleur", "Stockage", "Origine"];
    expect(pickable.map((item) => item.options.Origine)).toEqual(["Europe", "Japon"]);
    expect(
      valuesOf(optionChoices(pickable, withOrigin, { Couleur: "Noir", Stockage: "256 Go" }), "Origine"),
    ).toEqual([
      { value: "Europe", stock: 2 },
      { value: "Japon", stock: 1 },
    ]);
    // Le départ : le moins cher en stock, ici le Japon.
    expect(initialSelection(pickable, withOrigin).Origine).toBe("Japon");
  });

  it("nomme l'origine manquante quand les autres en ont une", () => {
    const unknown = variant({ Stockage: "256 Go", Couleur: "Noir" }, 1);
    expect(withOriginOption([europe, unknown])[1].options.Origine).toBe("Non précisée");
  });

  it("ne change rien quand tous les neufs ont la même origine, ou aucune", () => {
    const same = [europe, { ...europe, options: { Stockage: "512 Go", Couleur: "Noir" } }];
    expect(withOriginOption(same)).toBe(same);
    expect(withOriginOption(iphone18ProMax)).toBe(iphone18ProMax);
  });
});

// Une colonne d'une affiche d'accessoire mène à la fiche avec ses options (12/11).
describe("requestedSelection", () => {
  const pack = [
    variant({ Puissance: "20 W", Câble: "Lightning" }, 5, 6000),
    variant({ Puissance: "20 W", Câble: "USB-C" }, 5, 5900),
    variant({ Puissance: "45 W", Câble: "USB-C" }, 0, 7000),
  ];
  const packKeys = ["Puissance", "Câble"];

  it("choisit la variante demandée, même épuisée", () => {
    expect(requestedSelection(pack, packKeys, { Puissance: "45 W", Câble: "USB-C" })).toEqual({ Puissance: "45 W", Câble: "USB-C" });
  });

  it("complète avec la première variante qui a les options demandées", () => {
    expect(requestedSelection(pack, packKeys, { Câble: "Lightning" })).toEqual({ Puissance: "20 W", Câble: "Lightning" });
  });

  it("ignore une option inconnue ; sans option reconnue ou sans variante, null", () => {
    expect(requestedSelection(pack, packKeys, { Inconnue: "x", Puissance: "20 W" })).toEqual({ Puissance: "20 W", Câble: "Lightning" });
    expect(requestedSelection(pack, packKeys, { Inconnue: "x" })).toBeNull();
    expect(requestedSelection(pack, packKeys, { Puissance: "65 W" })).toBeNull();
    expect(requestedSelection(pack, packKeys, {})).toBeNull();
  });
});

describe("fixedOptions", () => {
  // iPhone 18 Pro d'Europe : un seul modèle de RAM et de SIM, seul le stockage change.
  const europe = [
    variant({ Stockage: "256 Go", SIM: "Une SIM + eSIM", RAM: "12 Go", Couleur: "Noir" }, 2),
    variant({ Stockage: "512 Go", SIM: "Une SIM + eSIM", RAM: "12 Go", Couleur: "Noir" }, 1, 385000),
  ];

  it("range dans les caractéristiques une option qui n'a qu'une valeur", () => {
    expect(fixedOptions(europe)).toEqual({ SIM: "Une SIM + eSIM", RAM: "12 Go" });
  });

  it("garde un vrai choix : le stockage a deux valeurs", () => {
    expect(fixedOptions(europe)).not.toHaveProperty("Stockage");
  });

  it("ne range jamais la couleur, qui a sa propre étape", () => {
    expect(fixedOptions([variant({ Couleur: "Noir", RAM: "8 Go" }, 1)])).toEqual({ RAM: "8 Go" });
  });

  it("une SIM différente (autre origine) redevient un choix", () => {
    const mixed = [...europe, variant({ Stockage: "256 Go", SIM: "eSIM seule", RAM: "12 Go", Couleur: "Noir" }, 1)];
    expect(fixedOptions(mixed)).toEqual({ RAM: "12 Go" });
  });

  it("ignore les variantes épuisées et les occasions", () => {
    const withSoldOut = [...europe, variant({ Stockage: "1 To", SIM: "eSIM seule", RAM: "12 Go", Couleur: "Noir" }, 0)];
    expect(fixedOptions(withSoldOut)).toEqual({ SIM: "Une SIM + eSIM", RAM: "12 Go" });
    const withDeal = [...europe, variant({ Stockage: "128 Go", RAM: "8 Go" }, 1, 200000, "refurbished")];
    expect(fixedOptions(withDeal)).toEqual({ SIM: "Une SIM + eSIM", RAM: "12 Go" });
  });

  it("sans neuf en stock, regarde tous les neufs", () => {
    expect(fixedOptions([variant({ RAM: "8 Go", Couleur: "Noir" }, 0)])).toEqual({ RAM: "8 Go" });
  });

  it("un PC à configuration unique : tout va dans les caractéristiques", () => {
    const pc = [variant({ Processeur: "Intel Core i7-11800H", RAM: "16 Go", Stockage: "1 To" }, 3)];
    expect(fixedOptions(pc)).toEqual({ Processeur: "Intel Core i7-11800H", RAM: "16 Go", Stockage: "1 To" });
  });
});

describe("pickerKeys : ce que le client peut vraiment choisir", () => {
  // Son iPhone 17 (26/12) : la SIM et la RAM ne sont renseignées que sur les Brume.
  const brume = [
    variant({ Couleur: "Brume", Stockage: "256 Go", SIM: "Une SIM + eSIM", RAM: "8 Go" }, 1),
    variant({ Couleur: "Brume", Stockage: "512 Go", SIM: "Une SIM + eSIM", RAM: "8 Go" }, 1, 240000),
  ];
  const model = [...brume, variant({ Couleur: "Sauge", Stockage: "256 Go" }, 1)];

  it("ne demande pas de choisir une SIM ou une RAM qui n'ont qu'une valeur dans la couleur montrée", () => {
    expect(pickerKeys(brume, model, "phone", true)).toEqual(["Stockage"]);
  });

  it("dans la visionneuse, montre le stockage même seul", () => {
    expect(pickerKeys([model[2]], model, "phone", true)).toEqual(["Stockage"]);
  });

  it("garde un vrai choix : deux RAM dans la couleur montrée", () => {
    const two = [...brume, variant({ Couleur: "Brume", Stockage: "256 Go", SIM: "Une SIM + eSIM", RAM: "12 Go" }, 1)];
    expect(pickerKeys(two, two, "phone", true)).toEqual(["Stockage", "RAM"]);
  });

  it("sur un accessoire, laisse la couleur même seule", () => {
    const cable = [variant({ Couleur: "Noir" }, 3)];
    expect(pickerKeys(cable, cable, "accessory", false)).toEqual(["Couleur"]);
  });
});
