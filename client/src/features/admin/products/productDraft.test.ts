import { describe, expect, it } from "vitest";
import type { AdminProduct } from "@/features/admin/api/productsApi";
import {
  asSaved,
  bodyFromDraft,
  draftFromProduct,
  emptyDraft,
  emptyVariant,
  fillMissingWarranties,
  invalidWarranty,
  missingBox,
  missingPartOrigins,
  unitDraft,
  variantBody,
  type VariantDraft,
  withCondition,
  withDefects,
  withMark,
  withReplacedParts, boxesToChoose } from "./productDraft";

// « Créer la fiche » depuis le Catalogue : la catégorie est déjà choisie, mais sa sorte
// n'est connue qu'une fois les catégories chargées (relecture du 04/11).
describe("fillMissingWarranties", () => {
  it("remplit la garantie vide des variantes d'une fiche préremplie, selon leur état", () => {
    const draft = emptyDraft({ categoryId: 1, brandId: 2, deviceModelId: 3, name: "iPhone 18 Pro" });
    const filled = fillMissingWarranties(
      { ...draft, variants: [...draft.variants, emptyVariant("refurbished")] },
      "phone",
    );
    expect(filled.variants.map((variant) => variant.warrantyMonths)).toEqual(["12", "6"]);
  });

  it("ne touche pas une garantie déjà tapée, ni un accessoire", () => {
    const draft = { ...emptyDraft(), variants: [{ ...emptyVariant(), warrantyMonths: "24" }] };
    expect(fillMissingWarranties(draft, "phone").variants[0].warrantyMonths).toBe("24");
    expect(fillMissingWarranties(emptyDraft(), "accessory").variants[0].warrantyMonths).toBe("");
  });
});

// Une affaire du formulaire : un écran compatible et une batterie d'origine.
const deal = (patch: Partial<VariantDraft> = {}): VariantDraft => ({
  ...emptyVariant("refurbished"),
  reference: "S24U-R-1",
  price: "169000",
  grade: "9",
  batteryHealth: "94",
  replacedParts: ["Écran", "Batterie"],
  partOrigins: { Écran: "compatible", Batterie: "origine" },
  ...patch,
});
const sent = (variant: VariantDraft) => bodyFromDraft({ ...emptyDraft(), variants: [variant] }).variants[0];

describe("missingPartOrigins", () => {
  it("donne les pièces changées d'une occasion sans choix « d'origine » ou « compatible »", () => {
    expect(missingPartOrigins(deal({ partOrigins: { Écran: "compatible" } }))).toEqual(["Batterie"]);
    expect(missingPartOrigins(deal())).toEqual([]);
  });

  it("ne demande rien pour un neuf scellé", () => {
    expect(missingPartOrigins({ ...deal({ partOrigins: {} }), condition: "new" })).toEqual([]);
  });
});

describe("bodyFromDraft", () => {
  it("envoie la boîte, les pièces compatibles et les détails d'une occasion", () => {
    expect(sent(deal({ withBox: true, details: "Comme neuf" }))).toMatchObject({
      withBox: true,
      compatibleParts: ["Écran"],
      details: "Comme neuf",
    });
  });

  it("n'envoie ni boîte, ni pièces compatibles, ni détails pour une occasion repassée en neuf scellé", () => {
    expect(sent({ ...deal({ withBox: true, details: "Comme neuf" }), condition: "new" })).toMatchObject({
      withBox: null,
      compatibleParts: [],
      details: "",
    });
  });
});

describe("withReplacedParts", () => {
  it("retire le choix d'une pièce décochée", () => {
    const next = withReplacedParts(deal(), ["Batterie"]);
    expect(next).toMatchObject({ replacedParts: ["Batterie"], partOrigins: { Batterie: "origine" } });
    expect(sent(next).compatibleParts).toEqual([]);
  });
});

// Les points posés à la main sur le dessin (27/11), pour les pièces et les défauts ajoutés hors des listes.
describe("Points sur le dessin", () => {
  const placed = () => {
    let variant = { ...deal(), replacedParts: ["Verre de l'écran", "Batterie"], defects: ["Bouton volume cassé"] };
    variant = withMark(variant, "parts", "Verre de l'écran", { x: 55, y: 110 });
    return withMark(variant, "defects", "Bouton volume cassé", { x: 100.5, y: 70 });
  };

  it("withMark pose le point d'une pièce ou d'un défaut, et le déplace en le reposant", () => {
    const moved = withMark(placed(), "defects", "Bouton volume cassé", { x: 30, y: 40 });
    expect(moved.diagramMarks.defects).toEqual({ "Bouton volume cassé": { x: 30, y: 40 } });
    expect(moved.diagramMarks.parts).toEqual({ "Verre de l'écran": { x: 55, y: 110 } });
  });

  it("une variante vide n'a aucun point, et deux variantes ne partagent jamais le même objet", () => {
    const a = emptyVariant();
    const b = emptyVariant();
    expect(a.diagramMarks).toEqual({ parts: {}, defects: {} });
    expect(a.diagramMarks).not.toBe(b.diagramMarks);
  });

  it("décocher un défaut retire son point, et garde celui des pièces", () => {
    const next = withDefects(placed(), []);
    expect(next.diagramMarks).toEqual({ parts: { "Verre de l'écran": { x: 55, y: 110 } }, defects: {} });
  });

  it("décocher une pièce retire son point", () => {
    const next = withReplacedParts(placed(), ["Batterie"]);
    expect(next.diagramMarks.parts).toEqual({});
    expect(next.diagramMarks.defects).toEqual({ "Bouton volume cassé": { x: 100.5, y: 70 } });
  });

  it("les points partent à l'API pour une occasion, seulement pour les valeurs cochées", () => {
    const stale = { ...placed(), diagramMarks: { ...placed().diagramMarks, defects: { ...placed().diagramMarks.defects, "Vieux défaut": { x: 1, y: 1 } } } };
    expect(sent(stale).diagramMarks).toEqual({
      parts: { "Verre de l'écran": { x: 55, y: 110 } },
      defects: { "Bouton volume cassé": { x: 100.5, y: 70 } },
    });
  });

  it("un neuf scellé n'envoie aucun point", () => {
    expect(sent({ ...placed(), condition: "new" }).diagramMarks).toEqual({ parts: {}, defects: {} });
  });
});

describe("draftFromProduct", () => {
  it("reprend la boîte, l'origine de chaque pièce et les détails", () => {
    const product = {
      name: "Galaxy S24 Ultra",
      description: "Test",
      categoryId: 1,
      deviceModelId: null,
      brandId: null,
      compatibleModels: [],
      specs: {},
      status: "published",
      variants: [
        {
          id: 7,
          reference: "S24U-R-1",
          options: {},
          price: 169000,
          stock: 1,
          condition: "refurbished",
          grade: 9,
          batteryHealth: 94,
          replacedParts: ["Écran", "Batterie"],
          compatibleParts: ["Écran"],
          defects: [],
          limitations: [],
          withBox: true,
          details: null,
          gifts: [],
        },
      ],
    } as unknown as AdminProduct;
    expect(draftFromProduct(product).variants[0]).toMatchObject({
      withBox: true,
      partOrigins: { Écran: "compatible", Batterie: "origine" },
      details: "",
    });
  });
});

describe("La garantie proposée par le formulaire", () => {
  it("met celle de DropZone selon le type et l'état", () => {
    expect(emptyVariant("refurbished", "phone").warrantyMonths).toBe("6");
    expect(emptyVariant("new", "tablet").warrantyMonths).toBe("12");
    expect(emptyVariant("new", "laptop").warrantyMonths).toBe("3");
    expect(emptyVariant("new", "accessory").warrantyMonths).toBe("");
    expect(emptyVariant().warrantyMonths).toBe("");
  });

  it("suit l'état quand le gérant passe de Neuf scellé à Occasion", () => {
    const changed = withCondition(emptyVariant("new", "phone"), "phone", "refurbished");
    expect(changed).toMatchObject({ condition: "refurbished", stock: "1", warrantyMonths: "6" });
  });

  it("garde une garantie tapée à la main", () => {
    const typed = { ...emptyVariant("new", "phone"), warrantyMonths: "24" };
    expect(withCondition(typed, "phone", "refurbished").warrantyMonths).toBe("24");
  });

  it("permet de saisir plusieurs unités pour une même occasion", () => {
    const changed = withCondition({ ...emptyVariant("new", "phone"), stock: "4" }, "phone", "refurbished");
    expect(changed.stock).toBe("4");
    expect(sent(deal({ stock: "4" })).stock).toBe(4);
  });

  it("envoie la garantie en nombre, et null pour un champ vide", () => {
    expect(sent(deal({ warrantyMonths: "6" })).warrantyMonths).toBe(6);
    expect(sent(deal({ warrantyMonths: "" })).warrantyMonths).toBeNull();
  });
});

// La base range `{}` quand aucun point n'est posé (valeur par défaut) : le formulaire doit pouvoir réenvoyer une telle fiche.
// Avant le 29/11, `keepMarks` plantait sur `parts` absent et « Enregistrer » ne faisait rien, sans un message.
describe("une occasion dont les points valent {} dans la base", () => {
  const stored = (diagramMarks: unknown) =>
    draftFromProduct({
      name: "iPhone 18 Pro Max",
      description: "Test",
      categoryId: 1,
      deviceModelId: null,
      brandId: null,
      compatibleModels: [],
      specs: {},
      status: "published",
      variants: [
        {
          id: 9,
          reference: "IP18PM-R-1",
          options: {},
          price: 289000,
          stock: 1,
          condition: "refurbished",
          grade: 9,
          batteryHealth: 90,
          replacedParts: ["Écran"],
          compatibleParts: [],
          defects: ["Rayure"],
          diagramMarks,
          limitations: [],
          withBox: true,
          details: null,
          gifts: [],
        },
      ],
    } as unknown as AdminProduct);

  it("complète les points manquants au lieu de planter à l'envoi", () => {
    for (const marks of [{}, { parts: {} }, { defects: {} }, null, undefined]) {
      const draft = stored(marks);
      expect(draft.variants[0].diagramMarks).toEqual({ parts: {}, defects: {} });
      expect(() => bodyFromDraft(draft)).not.toThrow();
      expect(bodyFromDraft(draft).variants[0].diagramMarks).toEqual({ parts: {}, defects: {} });
    }
  });

  it("garde les points déjà posés", () => {
    const draft = stored({ parts: { Écran: { x: 1, y: 2 } }, defects: {} });
    expect(bodyFromDraft(draft).variants[0].diagramMarks?.parts).toEqual({ Écran: { x: 1, y: 2 } });
  });
});

describe("Origine et référence", () => {
  it("les envoie telles quelles (l'API range un champ vide comme absent)", () => {
    expect(sent(deal({ origin: "Europe", reference: "51057" }))).toMatchObject({ origin: "Europe", reference: "51057" });
    expect(sent(deal({ origin: "", reference: "" }))).toMatchObject({ origin: "", reference: "" });
  });
});

describe("IMEI / N° de série", () => {
  it("part tel quel pour une occasion (l'API range un champ vide comme absent)", () => {
    expect(sent(deal({ serialNumber: "356938035643809" }))).toMatchObject({ serialNumber: "356938035643809" });
    expect(sent(deal({ serialNumber: "" }))).toMatchObject({ serialNumber: "" });
  });

  it("ne part pas pour une occasion repassée en neuf scellé : l'API le refuserait", () => {
    expect(sent({ ...deal({ serialNumber: "356938035643809" }), condition: "new" })).toMatchObject({ serialNumber: "" });
  });
});

describe("missingBox : la boîte d'une occasion importée, à corriger", () => {
  const imported = (condition: "new" | "refurbished") =>
    draftFromProduct({
      name: "Dell Latitude 5440",
      description: "Test",
      categoryId: 1,
      deviceModelId: null,
      brandId: null,
      compatibleModels: [],
      specs: {},
      status: "published",
      variants: [
        {
          id: 8,
          reference: "IG-0123456789",
          options: {},
          price: 109000,
          stock: 1,
          condition,
          grade: null,
          batteryHealth: null,
          replacedParts: [],
          compatibleParts: [],
          defects: [],
          limitations: [],
          withBox: null,
          details: null,
          warrantyMonths: 3,
          origin: "Europe",
          gifts: [],
        },
      ],
    } as unknown as AdminProduct).variants[0];

  it("signale une occasion dont l'annonce ne disait rien de la boîte", () => {
    const variant = imported("refurbished");
    expect(variant).toMatchObject({ withBox: null, warrantyMonths: "3", origin: "Europe", reference: "IG-0123456789" });
    expect(missingBox(variant)).toBe(true);
  });

  it("ne demande rien pour un neuf scellé, ni pour une occasion dont la boîte est choisie", () => {
    expect(missingBox(imported("new"))).toBe(false);
    expect(missingBox(deal({ withBox: false }))).toBe(false);
  });
});

// Le champ acceptait 0 à 99 alors que l'API veut 1 à 36 : un « 48 » n'était refusé qu'à
// l'envoi, par un message de l'API (décision de Mehdi du 04/11 : 1 à 36 partout).
describe("invalidWarranty : la garantie de 1 à 36 mois, comme l'API", () => {
  const withWarranty = (warrantyMonths: string) => ({ ...emptyVariant(), warrantyMonths });

  it("refuse 0 et plus de 36 mois", () => {
    expect(["0", "00", "37", "99"].map((months) => invalidWarranty(withWarranty(months)))).toEqual([true, true, true, true]);
  });

  it("accepte 1 à 36 mois, et un champ vide (un accessoire n'en annonce pas)", () => {
    expect(["1", "6", "36", ""].map((months) => invalidWarranty(withWarranty(months)))).toEqual([false, false, false, false]);
  });
});

describe("emptyDraft prérempli depuis le Catalogue", () => {
  it("met la catégorie, la marque, le modèle et son nom", () => {
    const draft = emptyDraft({ categoryId: 1, brandId: 2, deviceModelId: 3, name: "iPhone 18 Pro" });
    expect(draft).toMatchObject({ categoryId: 1, brandId: 2, deviceModelId: 3, name: "iPhone 18 Pro", status: "published" });
    expect(draft.variants).toHaveLength(1);
  });

  it("reste vide sans préremplissage", () => {
    expect(emptyDraft()).toMatchObject({ categoryId: null, brandId: null, deviceModelId: null, name: "" });
  });
});

// L'étape Couleur (05/11) : un exemplaire ajouté depuis la page d'une couleur.
describe("unitDraft", () => {
  it("pose la couleur et la garantie d'un neuf scellé", () => {
    const draft = unitDraft("phone", "new", "Glacier");
    expect(draft.options).toEqual({ Couleur: "Glacier" });
    expect(draft).toMatchObject({ condition: "new", warrantyMonths: "12", stock: "" });
  });

  it("prépare une occasion unique avec sa garantie", () => {
    expect(unitDraft("phone", "refurbished", "Glacier")).toMatchObject({
      condition: "refurbished",
      stock: "1",
      warrantyMonths: "6",
      options: { Couleur: "Glacier" },
    });
  });
});

describe("variantBody", () => {
  it("convertit une variante comme le formulaire produit", () => {
    const draft = { ...unitDraft("phone", "new", "Glacier"), reference: "IP18P-256", price: "280000", stock: "2" };
    draft.options = { ...draft.options, Stockage: "256 Go" };
    expect(variantBody(draft)).toMatchObject({
      reference: "IP18P-256",
      options: { Couleur: "Glacier", Stockage: "256 Go" },
      price: 280000,
      stock: 2,
      warrantyMonths: 12,
      withBox: null,
    });
  });
});

// Les téléphones compatibles de chaque taille de verre (refonte du 12/11).
describe("Téléphones compatibles d'une variante", () => {
  it("les garde dans le brouillon et les renvoie à l'API", () => {
    const product = {
      name: "Verre incassable Full glue 9H",
      description: "Test",
      categoryId: 4,
      deviceModelId: null,
      brandId: 9,
      makerId: null,
      compatibleModels: [],
      specs: {},
      status: "published",
      variants: [
        {
          id: 11,
          reference: "VER-FG-67",
          options: { "Taille de l'écran": "6,7 pouces" },
          price: 1500,
          stock: 10,
          condition: "new",
          grade: null,
          batteryHealth: null,
          replacedParts: [],
          compatibleParts: [],
          defects: [],
          limitations: [],
          withBox: null,
          details: null,
          gifts: [],
          compatibleModelIds: [3, 4],
        },
      ],
    } as unknown as AdminProduct;
    const draft = draftFromProduct(product);
    expect(draft.variants[0].compatibleModelIds).toEqual([3, 4]);
    expect(bodyFromDraft(draft).variants[0].compatibleModelIds).toEqual([3, 4]);
  });

  it("part d'une liste vide pour une nouvelle variante", () => {
    expect(emptyVariant("new", "accessory").compatibleModelIds).toEqual([]);
  });
});

// Le prix d'achat (14/11) : facultatif, vide = inconnu (null), jamais 0 par erreur.
describe("Prix d'achat d'une variante", () => {
  it("part en nombre quand il est rempli, en null quand il est vide", () => {
    const draft = { ...unitDraft("phone", "new", "Glacier"), reference: "IP18P-256", price: "280000", stock: "2" };
    expect(variantBody({ ...draft, purchasePrice: "250000" }).purchasePrice).toBe(250000);
    expect(variantBody({ ...draft, purchasePrice: "" }).purchasePrice).toBeNull();
  });

  it("une nouvelle variante n'a pas de prix d'achat", () => {
    expect(emptyVariant().purchasePrice).toBe("");
  });
});

// Le brouillon par variante (23/11) : chaque variante envoie son statut, le produit est toujours publié.
describe("statut des variantes", () => {
  it("une nouvelle variante est publiée, et peut passer en brouillon", () => {
    const variant = emptyVariant("new", "phone");
    expect(variant.status).toBe("published");
    expect(variantBody({ ...variant, status: "draft" }).status).toBe("draft");
  });

  it("le produit part toujours publié, quel que soit l'ancien statut", () => {
    expect(bodyFromDraft({ ...emptyDraft(), status: "draft" }).status).toBe("published");
  });
});

// La fiche en consultation (04/12) : l'API retire le prix d'achat à un compte sans coûts, la clé n'existe pas.
describe("draftFromProduct sans les coûts", () => {
  it("laisse le prix d'achat vide quand la réponse ne le porte pas", () => {
    const product = {
      compatibleModels: [],
      specs: {},
      variants: [{ id: 1, reference: "A", options: {}, price: 100, stock: 1, condition: "new", grade: null, batteryHealth: null, replacedParts: [], compatibleParts: [], defects: [], limitations: [], gifts: [], warrantyMonths: null, withBox: true, marks: [] }],
    } as unknown as AdminProduct;
    expect(draftFromProduct(product).variants[0]!.purchasePrice).toBe("");
  });
});

// Le stock lu à l'ouverture de la fiche (13/12) : l'API refuse l'enregistrement s'il a changé entre-temps.
describe("loadedStock", () => {
  const product = {
    specs: {},
    compatibleModels: [],
    variants: [{ id: 7, options: {}, price: 1000, stock: 3, condition: "new", replacedParts: [], compatibleParts: [], defects: [], gifts: [] }],
  } as unknown as AdminProduct;

  it("envoie le stock lu, même quand le stock est modifié dans la fiche", () => {
    const draft = draftFromProduct(product);
    draft.variants[0].stock = "5";
    expect(bodyFromDraft(draft).variants[0]).toMatchObject({ stock: 5, loadedStock: 3 });
  });

  it("devient le stock envoyé après un enregistrement réussi", () => {
    const draft = draftFromProduct(product);
    draft.variants[0].stock = "5";
    expect(asSaved(draft).variants[0].loadedStock).toBe(5);
  });

  it("n'existe pas pour une variante nouvelle", () => {
    expect(bodyFromDraft(emptyDraft()).variants[0].loadedStock).toBeUndefined();
  });
});

describe("boxesToChoose", () => {
  const deal = (key: string, withBox: boolean | null) => ({ key, reference: key, condition: "refurbished", withBox }) as VariantDraft;
  const imported = [deal("A", null), deal("B", null)];

  it("ne réclame que la boîte de la variante ouverte, pas celle des autres déjà enregistrées", () => {
    expect(boxesToChoose([deal("A", false), deal("B", null)], imported, "A")).toEqual([]);
    expect(boxesToChoose(imported, imported, "A")).toEqual(["A"]);
    expect(boxesToChoose(imported, imported, null)).toEqual([]);
  });

  it("réclame celle de toute variante nouvelle, et de toutes à la création", () => {
    expect(boxesToChoose([...imported, deal("C", null)], imported, null)).toEqual(["C"]);
    expect(boxesToChoose(imported, [], null)).toEqual(["A", "B"]);
  });
});
