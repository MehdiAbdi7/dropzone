import { brandsOf, categoriesOf, deviceOfModel, namedByDevice, partFullState } from "./partsView";
import { describe, expect, it } from "vitest";
import {
  listParts,
  modelsLine,
  activeCategoryId,
  arrivalProblem,
  byCategory,
  averageAfterArrival,
  categoryChoiceProblem,
  categoryNameProblem,
  deviceStep,
  isOutOfStock,
  modelOptions,
  modelSuggestions,
  movementLabel,
  partDraftProblem,
  partEditProblem,
  partPatchBody,
  partsOfModel,
  partsWithoutModel,
  stockProblem,
  visibleParts,
} from "./partsView";

// Les catégories de pièces (21/11) : le nom, la catégorie ouverte par défaut, ce que montre la page, le déplacement.
const categories = [
  { id: 4, name: "Afficheur", partsCount: 1 },
  { id: 7, name: "Batterie", partsCount: 2 },
];

describe("categoryNameProblem", () => {
  it("accepte un nom de 1 à 40 caractères", () => {
    expect(categoryNameProblem("Batterie")).toBeNull();
    expect(categoryNameProblem("x".repeat(40))).toBeNull();
  });

  it("refuse un nom vide ou trop long, en français", () => {
    expect(categoryNameProblem("   ")).toBe("Le nom de la catégorie : 1 caractère au minimum.");
    expect(categoryNameProblem("x".repeat(41))).toBe("Le nom de la catégorie : 40 caractères au maximum.");
  });
});

describe("categoryChoiceProblem", () => {
  it("demande de choisir une catégorie avant de créer une pièce", () => {
    expect(categoryChoiceProblem(null)).toBe("Choisissez la catégorie de la pièce.");
    expect(categoryChoiceProblem(7)).toBeNull();
  });
});

describe("activeCategoryId", () => {
  it("garde la catégorie demandée si elle existe", () => {
    expect(activeCategoryId(categories, 7)).toBe(7);
  });

  it("sinon ouvre la première (la catégorie vient d'être supprimée, ou rien n'est choisi)", () => {
    expect(activeCategoryId(categories, 99)).toBe(4);
    expect(activeCategoryId(categories, null)).toBe(4);
  });

  it("rien quand il n'y a aucune catégorie", () => {
    expect(activeCategoryId([], 7)).toBeNull();
  });
});

describe("visibleParts", () => {
  const parts = [
    { id: 1, name: "Batterie iPhone 13", categoryId: 7 },
    { id: 2, name: "Batterie iPhone 15", categoryId: 7 },
    { id: 3, name: "Écran iPhone 13", categoryId: 4 },
  ];

  it("« Toutes » (null) : les pièces de toutes les catégories", () => {
    expect(visibleParts(parts, null, "")).toEqual(parts);
  });

  it("sans recherche : les pièces de la catégorie ouverte", () => {
    expect(visibleParts(parts, 7, "").map((part) => part.id)).toEqual([1, 2]);
    expect(visibleParts(parts, 4, "").map((part) => part.id)).toEqual([3]);
  });

  it("la recherche reste dans la catégorie choisie ; sans catégorie, elle cherche partout", () => {
    expect(visibleParts(parts, 7, "iphone 13").map((part) => part.id)).toEqual([1]);
    expect(visibleParts(parts, 7, "ecran")).toEqual([]);
    expect(visibleParts(parts, null, "iphone 13").map((part) => part.id)).toEqual([1, 3]);
  });
});

describe("partPatchBody et la catégorie", () => {
  const part = { name: "Batterie iPhone 13", purchasePrice: 3_500, salePrice: 6_000, categoryId: 7 };

  it("envoie la catégorie seulement si elle a changé", () => {
    expect(partPatchBody(part, { ...part, categoryId: 4 })).toEqual({ categoryId: 4 });
    expect(partPatchBody(part, part)).toEqual({});
  });
});

// Les règles de saisie de la page Pièces (18/11) : les mêmes bornes que l'API, dites en français avant l'envoi.
const draft = { name: "Batterie iPhone 13", purchasePrice: 3_500, salePrice: 6_000, stock: 2 };

describe("partDraftProblem", () => {
  it("accepte un brouillon valide, prix et stock à 0 compris", () => {
    expect(partDraftProblem(draft)).toBeNull();
    expect(partDraftProblem({ ...draft, purchasePrice: 0, salePrice: 0, stock: 0 })).toBeNull();
  });

  it("refuse un nom trop court ou trop long", () => {
    expect(partDraftProblem({ ...draft, name: " a " })).toMatch(/nom/i);
    expect(partDraftProblem({ ...draft, name: "x".repeat(81) })).toMatch(/nom/i);
  });

  it("refuse un prix vide (NaN), négatif, décimal ou trop grand, en nommant le prix", () => {
    expect(partDraftProblem({ ...draft, purchasePrice: Number.NaN })).toMatch(/prix d'achat/i);
    expect(partDraftProblem({ ...draft, purchasePrice: -1 })).toMatch(/prix d'achat/i);
    expect(partDraftProblem({ ...draft, salePrice: 12.5 })).toMatch(/prix de vente/i);
    expect(partDraftProblem({ ...draft, salePrice: 10_000_001 })).toMatch(/prix de vente/i);
  });

  it("refuse un stock de départ vide, négatif ou décimal", () => {
    expect(partDraftProblem({ ...draft, stock: Number.NaN })).toMatch(/stock/i);
    expect(partDraftProblem({ ...draft, stock: -1 })).toMatch(/stock/i);
    expect(partDraftProblem({ ...draft, stock: 1.5 })).toMatch(/stock/i);
  });
});

describe("arrivalProblem", () => {
  it("refuse une quantité de 0, trop grande ou vide", () => {
    expect(arrivalProblem({ quantity: 0, unitCost: 100 })).toMatch(/quantité/i);
    expect(arrivalProblem({ quantity: 10_001, unitCost: 100 })).toMatch(/quantité/i);
    expect(arrivalProblem({ quantity: Number.NaN, unitCost: 100 })).toMatch(/quantité/i);
  });

  it("refuse un prix d'achat vide ou négatif", () => {
    expect(arrivalProblem({ quantity: 1, unitCost: Number.NaN })).toMatch(/prix d'achat/i);
    expect(arrivalProblem({ quantity: 1, unitCost: -1 })).toMatch(/prix d'achat/i);
  });

  it("accepte un arrivage à 0 DA (pièces récupérées)", () => {
    expect(arrivalProblem({ quantity: 2, unitCost: 0 })).toBeNull();
  });
});

describe("stockProblem", () => {
  it("refuse un stock négatif, décimal ou vide", () => {
    expect(stockProblem(-1, 4)).toMatch(/stock/i);
    expect(stockProblem(2.5, 4)).toMatch(/stock/i);
    expect(stockProblem(Number.NaN, 4)).toMatch(/stock/i);
  });

  it("dit quand le stock compté est déjà celui de la pièce", () => {
    expect(stockProblem(4, 4)).toBe("Le stock est déjà de 4");
  });

  it("accepte un stock compté différent", () => {
    expect(stockProblem(3, 4)).toBeNull();
    expect(stockProblem(0, 4)).toBeNull();
  });
});

describe("isOutOfStock", () => {
  it("vrai seulement à 0", () => {
    expect(isOutOfStock({ stock: 0 })).toBe(true);
    expect(isOutOfStock({ stock: 1 })).toBe(false);
  });
});

describe("movementLabel", () => {
  it("dit un arrivage et une correction, avec leur signe", () => {
    expect(movementLabel({ kind: "arrival", delta: 2 })).toBe("Arrivage de 2");
    expect(movementLabel({ kind: "correction", delta: -1 })).toBe("Correction : −1");
    expect(movementLabel({ kind: "correction", delta: 3 })).toBe("Correction : +3");
  });
});

// L'aperçu du prix d'achat moyen dans la fenêtre d'arrivage : la même formule que l'API (partMath.ts).
describe("averageAfterArrival", () => {
  it("2 en stock à 3 500 plus 2 à 0 donnent 1 750", () => {
    expect(averageAfterArrival({ stock: 2, purchasePrice: 3_500 }, { quantity: 2, unitCost: 0 })).toBe(1_750);
  });

  it("sans stock, le prix de l'arrivage", () => {
    expect(averageAfterArrival({ stock: 0, purchasePrice: 5_000 }, { quantity: 3, unitCost: 2_800 })).toBe(2_800);
  });

  it("rien tant que la saisie est incomplète", () => {
    expect(averageAfterArrival({ stock: 2, purchasePrice: 3_500 }, { quantity: Number.NaN, unitCost: 0 })).toBeNull();
    expect(averageAfterArrival({ stock: 2, purchasePrice: 3_500 }, { quantity: 0, unitCost: 100 })).toBeNull();
  });
});

// « Modifier » n'envoie que ce qui a changé : le prix d'achat est une moyenne recalculée à chaque arrivage, un
// renommage ne doit jamais la remettre à la valeur vue à l'ouverture de la fenêtre.
describe("partPatchBody", () => {
  const part = { name: "Batterie iPhone 13", purchasePrice: 3_500, salePrice: 6_000 };

  it("un renommage n'envoie que le nom, jamais le prix d'achat", () => {
    expect(partPatchBody(part, { ...part, name: "Batterie iPhone 13 Pro" })).toEqual({ name: "Batterie iPhone 13 Pro" });
  });

  it("n'envoie que le prix changé", () => {
    expect(partPatchBody(part, { ...part, salePrice: 6_500 })).toEqual({ salePrice: 6_500 });
    expect(partPatchBody(part, { ...part, purchasePrice: 3_000 })).toEqual({ purchasePrice: 3_000 });
  });

  it("compare le nom sans les espaces autour, et rien n'est envoyé quand rien n'a changé", () => {
    expect(partPatchBody(part, { ...part, name: "  Batterie iPhone 13 " })).toEqual({});
  });
});

// En modification, le stock n'est pas un champ de la fenêtre : il ne doit pas empêcher d'enregistrer.
describe("partEditProblem", () => {
  it("accepte un nom et des prix valides", () => {
    expect(partEditProblem({ name: "Batterie", purchasePrice: 0, salePrice: 0 })).toBeNull();
  });

  it("dit le nom ou le prix fautif", () => {
    expect(partEditProblem({ name: "a", purchasePrice: 1, salePrice: 1 })).toMatch(/nom/i);
    expect(partEditProblem({ name: "Batterie", purchasePrice: Number.NaN, salePrice: 1 })).toMatch(/prix d'achat/i);
    expect(partEditProblem({ name: "Batterie", purchasePrice: 1, salePrice: -1 })).toMatch(/prix de vente/i);
  });
});

// Les pièces rangées par téléphone (03/12) : le choix des appareils compatibles.
const brands = [
  { id: 3, name: "iPhone", category: "Smartphones", series: [{ id: 8, name: "iPhone 13", models: [{ id: 21, name: "iPhone 13" }, { id: 22, name: "iPhone 13 Pro" }] }] },
  { id: 4, name: "Samsung", category: "Smartphones", series: [{ id: 9, name: "Galaxy S24", models: [{ id: 30, name: "Galaxy S24" }] }] },
];

describe("modelOptions", () => {
  it("écrit la marque devant le modèle, sans la répéter", () => {
    expect(modelOptions(brands)).toEqual([
      { id: 21, label: "iPhone 13", brandId: 3, seriesId: 8 },
      { id: 22, label: "iPhone 13 Pro", brandId: 3, seriesId: 8 },
      { id: 30, label: "Samsung Galaxy S24", brandId: 4, seriesId: 9 },
    ]);
  });
});

describe("modelSuggestions", () => {
  const options = modelOptions(brands);

  it("ne propose rien sans recherche", () => {
    expect(modelSuggestions(options, "  ", [])).toEqual([]);
  });

  it("trouve chaque mot tapé, dans n'importe quel ordre, sans les appareils déjà choisis", () => {
    expect(modelSuggestions(options, "pro 13", []).map((option) => option.id)).toEqual([22]);
    expect(modelSuggestions(options, "iphone", [21]).map((option) => option.id)).toEqual([22]);
  });

  it("en propose 12 au plus", () => {
    const many = Array.from({ length: 20 }, (_, id) => ({ id, label: `Galaxy ${id}`, brandId: 1, seriesId: 1 }));
    expect(modelSuggestions(many, "galaxy", [])).toHaveLength(12);
  });
});

describe("partPatchBody et les appareils", () => {
  const part = { name: "Batterie", purchasePrice: 1, salePrice: 2, modelIds: [21, 22] };

  it("n'envoie rien pour les mêmes appareils dans un autre ordre", () => {
    expect(partPatchBody(part, { ...part, modelIds: [22, 21] })).toEqual({});
  });

  it("envoie la nouvelle liste, même vide", () => {
    expect(partPatchBody(part, { ...part, modelIds: [21, 30] })).toEqual({ modelIds: [21, 30] });
    expect(partPatchBody(part, { ...part, modelIds: [] })).toEqual({ modelIds: [] });
  });
});

// Le parcours marque, série, modèle de la page Pièces (03/12).
describe("les pièces d'un appareil", () => {
  const parts = [
    { id: 1, categoryId: 7, modelIds: [21, 22] },
    { id: 2, categoryId: 4, modelIds: [22] },
    { id: 3, categoryId: 7, modelIds: [] },
    { id: 4, categoryId: 7 },
  ];
  const ids = (list: { id: number }[]) => list.map((part) => part.id);

  it("partsOfModel : celles liées à ce modèle", () => {
    expect(ids(partsOfModel(parts, 22))).toEqual([1, 2]);
    expect(ids(partsOfModel(parts, 30))).toEqual([]);
  });

  it("partsWithoutModel : liste vide, ou absente (API pas encore à jour)", () => {
    expect(ids(partsWithoutModel(parts, [21, 22]))).toEqual([3, 4]);
  });

  it("partsWithoutModel : aussi celles dont aucun appareil n'est dans le parcours (modèle sorti de sa série)", () => {
    expect(ids(partsWithoutModel(parts, [21]))).toEqual([2, 3, 4]);
  });

  it("byCategory : dans l'ordre des catégories, sans les catégories vides", () => {
    const grouped = byCategory(partsOfModel(parts, 22), [...categories, { id: 9, name: "Vitre", partsCount: 0 }]);
    expect(grouped.map((group) => [group.name, ids(group.parts)])).toEqual([["Afficheur", [2]], ["Batterie", [1]]]);
  });
});

describe("deviceStep", () => {
  const step = (query: string) => {
    const found = deviceStep(brands, new URLSearchParams(query));
    return [found.brand?.id, found.series?.id, found.model?.id];
  };

  it("descend marque, série, modèle", () => {
    expect(step("")).toEqual([undefined, undefined, undefined]);
    expect(step("marque=3")).toEqual([3, undefined, undefined]);
    expect(step("marque=3&serie=8&modele=22")).toEqual([3, 8, 22]);
  });

  it("un numéro inconnu, ou rangé ailleurs, ramène à l'étape précédente", () => {
    expect(step("marque=99&serie=8")).toEqual([undefined, undefined, undefined]);
    expect(step("marque=4&serie=8&modele=22")).toEqual([4, undefined, undefined]);
    expect(step("marque=3&serie=8&modele=30")).toEqual([3, 8, undefined]);
  });
});

describe("listParts et modelsLine (13/12)", () => {
  const labels = new Map([[1, "iPhone 13"], [2, "iPhone 14"], [3, "Samsung Galaxy S24"]]);
  const parts = [
    { name: "Batterie", categoryId: 10, stock: 3, modelIds: [1] },
    { name: "Écran OLED", categoryId: 20, stock: 0, modelIds: [1, 2] },
    { name: "Écran LCD", categoryId: 20, stock: 5, modelIds: [3] },
  ];
  const base = { categoryId: null, stock: "all" as const, search: "", modelLabels: labels };
  it("filtre par disponibilité", () => {
    expect(listParts(parts, { ...base, stock: "in" }).map((part) => part.name)).toEqual(["Batterie", "Écran LCD"]);
    expect(listParts(parts, { ...base, stock: "out" }).map((part) => part.name)).toEqual(["Écran OLED"]);
  });
  it("filtre par catégorie", () => {
    expect(listParts(parts, { ...base, categoryId: 20 }).map((part) => part.name)).toEqual(["Écran LCD", "Écran OLED"]);
  });
  it("trouve par le nom ou par l'appareil, sans accents ni majuscules, tous les mots", () => {
    expect(listParts(parts, { ...base, search: "ecran" })).toHaveLength(2);
    expect(listParts(parts, { ...base, search: "IPHONE 13" }).map((part) => part.name)).toEqual(["Batterie", "Écran OLED"]);
    expect(listParts(parts, { ...base, search: "iphone 13 batterie" }).map((part) => part.name)).toEqual(["Batterie"]);
    expect(listParts(parts, { ...base, search: "galaxy lcd" })).toHaveLength(1);
  });
  it("résume les appareils", () => {
    expect(modelsLine([1], labels)).toBe("iPhone 13");
    expect(modelsLine([1, 2, 3], labels)).toBe("iPhone 13, iPhone 14 et 1 autre");
    expect(modelsLine(undefined, labels)).toBe("");
  });
});

// Depuis le 16/12 : les pièces de smartphone et de PC portable sont séparées.
describe("les pièces par type d'appareil", () => {
  const brands = [
    { id: 1, name: "Apple", category: "Smartphones", kind: "phone", series: [{ id: 1, name: "iPhone 13", models: [{ id: 11, name: "iPhone 13" }] }] },
    { id: 2, name: "Dell", category: "PC portables", kind: "laptop", series: [{ id: 2, name: "Latitude", models: [{ id: 21, name: "Latitude 5420" }] }] },
  ];
  const categories = [{ id: 1, name: "Batterie" }, { id: 2, name: "Batterie", device: "laptop" as const }];

  it("chaque type a ses catégories ; sans type (API d'avant), c'est un smartphone", () => {
    expect(categoriesOf(categories, "phone").map((category) => category.id)).toEqual([1]);
    expect(categoriesOf(categories, "laptop").map((category) => category.id)).toEqual([2]);
  });

  it("l'appareil donne le type, et un appareil inconnu ne filtre rien", () => {
    expect(deviceOfModel(brands, 11)).toBe("phone");
    expect(deviceOfModel(brands, 21)).toBe("laptop");
    expect(deviceOfModel(brands, 99)).toBeNull();
    expect(brandsOf(brands, "laptop").map((brand) => brand.name)).toEqual(["Dell"]);
  });

  it("mélangées, les catégories de PC se distinguent", () => {
    expect(namedByDevice(categories).map((category) => category.name)).toEqual(["Batterie", "Batterie (PC)"]);
  });

  it("l'état complet d'une pièce", () => {
    expect(partFullState({})).toBe("Neuve · D'origine");
    expect(partFullState({ salvaged: true, compatible: true, batteryHealth: 88 })).toBe("Récupérée · Compatible · Santé 88 %");
  });
});
