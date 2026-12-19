import { describe, expect, it } from "vitest";
import type { ProductDetail, SeriesPoster } from "@/types/api";
import {
  accessoryJourney,
  type JourneyInput,
  categoryJourney,
  journeyBackHref,
  journeyProgress,
  journeySteps,
  journeyTitle, withChoice,
  productJourney,
  seriesJourney,
} from "./journey";

// Un Huawei P30 Pro : catégorie smartphones, marque Huawei, série Huawei P30, avec des couleurs.
const base: JourneyInput = {
  category: { name: "Smartphones", slug: "smartphones" },
  brand: { name: "Huawei", slug: "huawei" },
  series: { name: "Huawei P30", slug: "huawei-p30" },
  model: { name: "P30 Pro", slug: "p30-pro" },
  hasColors: true,
  condition: null,
  color: null,
  current: "model",
};

const keys = (input: JourneyInput) => journeySteps(input).map((step) => step.key);

// Un modèle sans couleurs (29/11 : Neuf / Occasion est une étape à part seulement pour lui).
const plain: JourneyInput = { ...base, hasColors: false };

describe("journeySteps", () => {
  it("sur la page de la série : deux étapes faites, le modèle en cours, l'état puis la couleur à venir", () => {
    const steps = journeySteps({ ...base, model: null });
    expect(steps.map((step) => step.label)).toEqual(["Catégorie", "Marque et série", "Modèle", "État", "Couleur et offres"]);
    expect(steps.map((step) => step.status)).toEqual(["done", "done", "current", "todo", "todo"]);
    expect(steps.map((step) => step.value)).toEqual(["Smartphones", "Huawei P30", "À choisir", null, null]);
  });

  it("donne à chaque étape l'adresse de la page où ce choix se fait", () => {
    const steps = journeySteps({ ...base, condition: "new", color: null });
    expect(steps.map((step) => step.href)).toEqual([
      "/boutique",
      "/boutique/smartphones/huawei",
      "/boutique/smartphones/huawei/huawei-p30",
      "/produits/p30-pro",
      "/produits/p30-pro/couleurs?etat=neuf",
    ]);
  });

  it("n'a pas d'adresse pour l'état ni la couleur tant que le modèle est inconnu", () => {
    const steps = journeySteps({ ...base, model: null });
    expect(steps[3].href).toBeNull();
    expect(steps[4].href).toBeNull();
  });

  it("la couleur n'a pas d'adresse tant que l'état n'est pas choisi", () => {
    expect(journeySteps({ ...base, current: "condition" })[4].href).toBeNull();
  });

  it("un modèle sans couleurs garde l'étape État, qui mène à la page du modèle", () => {
    const steps = journeySteps({ ...plain, current: "condition" });
    expect(steps.map((step) => step.key)).toEqual(["category", "series", "model", "condition"]);
    expect(steps[3].href).toBe("/produits/p30-pro");
  });

  it("sur la fiche finale : toutes les étapes sont faites, avec l'état choisi", () => {
    const steps = journeySteps({ ...plain, condition: "refurbished", current: "end" });
    expect(steps.every((step) => step.status === "done")).toBe(true);
    expect(steps.map((step) => step.value)).toEqual(["Smartphones", "Huawei P30", "P30 Pro", "Occasion"]);
  });

  it("sur la page des couleurs : toutes les étapes d'avant sont faites, la couleur en cours", () => {
    const steps = journeySteps({ ...base, condition: "new", current: "color" });
    expect(steps.map((step) => step.status)).toEqual(["done", "done", "done", "done", "current"]);
    expect(steps[3].value).toBe("Neuf scellé");
    // Le retour mène au choix de l'état, sur la page du modèle.
    expect(journeyBackHref(steps)).toBe("/produits/p30-pro");
  });

  it("garde l'étape Marque d'un produit sans série", () => {
    expect(keys({ ...base, series: null })).toEqual(["category", "brand", "model", "condition", "color"]);
  });

  it("range un produit sans marque dans « Autres »", () => {
    const steps = journeySteps({ ...base, brand: null, series: null });
    expect(steps[1].value).toBe("Autres");
    expect(steps[2].href).toBe("/boutique/smartphones/autres");
  });

  it("un modèle sans couleurs n'a pas d'étape Couleur", () => {
    expect(keys(plain)).toEqual(["category", "series", "model", "condition"]);
  });
});

describe("journeyProgress", () => {
  it("compte l'étape en cours sur le total réel", () => {
    expect(journeyProgress(journeySteps({ ...base, model: null }))).toEqual({ position: 3, total: 5, kicker: "ÉTAPE 3 SUR 5" });
  });

  it("compte aussi sur cinq quand il n'y a pas de série", () => {
    const steps = journeySteps({ ...base, model: null, series: null });
    expect(journeyProgress(steps)).toEqual({ position: 3, total: 5, kicker: "ÉTAPE 3 SUR 5" });
  });

  it("dit que tout est choisi sur la fiche finale", () => {
    const steps = journeySteps({ ...plain, condition: "new", current: "end" });
    expect(journeyProgress(steps)).toEqual({ position: null, total: 4, kicker: "TOUT EST CHOISI" });
  });
});

describe("journeyBackHref", () => {
  it("de la page de la série, remonte à la page de la marque (où la série se choisit)", () => {
    expect(journeyBackHref(journeySteps({ ...base, model: null }))).toBe("/boutique/smartphones/huawei");
  });

  it("du choix de l'état (modèle sans couleurs), remonte à la page de la série", () => {
    expect(journeyBackHref(journeySteps({ ...plain, current: "condition" }))).toBe("/boutique/smartphones/huawei/huawei-p30");
  });

  it("de la fiche finale, remonte au choix de l'état", () => {
    expect(journeyBackHref(journeySteps({ ...plain, current: "end", condition: "new" }))).toBe("/produits/p30-pro");
  });

  it("n'a pas de retour quand l'étape en cours est la première", () => {
    expect(journeyBackHref(journeySteps({ ...base, current: "category" }))).toBeNull();
  });
});

describe("journeyTitle", () => {
  it("dit ce qu'il faut faire à chaque étape", () => {
    expect(journeyTitle("category")).toBe("Choisissez votre catégorie");
    expect(journeyTitle("brand")).toBe("Choisissez votre marque");
    expect(journeyTitle("series")).toBe("Choisissez la marque et la série");
    expect(journeyTitle("model")).toBe("Choisissez votre modèle");
    expect(journeyTitle("condition")).toBe("Neuf scellé ou occasion ?");
    expect(journeyTitle("color")).toBe("Choisissez la couleur et l'offre");
    expect(journeyTitle("end")).toBe("Prêt à commander");
  });
});

const product = (over: Partial<ProductDetail>): ProductDetail =>
  ({
    name: "P30 Pro",
    slug: "p30-pro",
    category: { name: "Smartphones", slug: "smartphones", kind: "phone" },
    brand: { name: "Huawei", slug: "huawei" },
    series: { name: "Huawei P30", slug: "huawei-p30" },
    colors: [{ name: "Noir", photoUrl: null }],
    ...over,
  }) as ProductDetail;

describe("productJourney", () => {
  it("reprend la catégorie, la marque, la série et le modèle du produit", () => {
    expect(productJourney(product({}), "condition", null, null)).toEqual({
      category: { name: "Smartphones", slug: "smartphones" },
      brand: { name: "Huawei", slug: "huawei" },
      series: { name: "Huawei P30", slug: "huawei-p30" },
      model: { name: "P30 Pro", slug: "p30-pro" },
      hasColors: true,
      condition: null,
      color: null,
      current: "condition",
    });
  });

  it("n'a ni série ni couleurs quand le produit n'en a pas", () => {
    const input = productJourney(product({ series: null, colors: [] }), "end", "new", null);
    expect(input.series).toBeNull();
    expect(input.hasColors).toBe(false);
    expect(input.condition).toBe("new");
  });
});

describe("seriesJourney", () => {
  it("met l'étape Modèle en cours, sans modèle choisi, avec les couleurs à venir", () => {
    const poster = {
      name: "Huawei P30",
      slug: "huawei-p30",
      category: { name: "Smartphones", slug: "smartphones" },
      brand: { name: "Huawei", slug: "huawei" },
      models: [],
    } as SeriesPoster;
    expect(seriesJourney(poster)).toEqual({
      category: { name: "Smartphones", slug: "smartphones" },
      brand: { name: "Huawei", slug: "huawei" },
      series: { name: "Huawei P30", slug: "huawei-p30" },
      model: null,
      hasColors: true,
      condition: null,
      color: null,
      current: "model",
    });
  });
});

describe("withChoice", () => {
  const steps = journeySteps(productJourney(product({}), "color", null, null));

  it("marque l'étape en cours comme choisie quand une offre est affichée", () => {
    const last = withChoice(steps, "Noir").at(-1);
    expect(last).toMatchObject({ status: "current", chosen: true, value: "Noir" });
  });

  it("ne change rien sans choix", () => {
    expect(withChoice(steps, null)).toEqual(steps);
  });

  it("ne touche pas aux autres étapes", () => {
    expect(withChoice(steps, "Noir").slice(0, -1)).toEqual(steps.slice(0, -1));
  });
});

describe("la page d'une catégorie (11/12 : le parcours se montre dès la catégorie choisie)", () => {
  const category = { name: "Smartphones", slug: "smartphones" };

  it("marque et série sont une seule étape, avec ou sans marque dans l'adresse : le retour mène à la catégorie", () => {
    for (const brand of [null, { name: "Samsung", slug: "samsung" }]) {
      const steps = journeySteps(categoryJourney(category, brand));
      expect(journeyProgress(steps)).toMatchObject({ position: 2, total: 5 });
      expect(journeyBackHref(steps)).toBe("/boutique");
    }
  });

  it("« Autres » n'a pas de série : on choisit directement le modèle", () => {
    const steps = journeySteps(categoryJourney(category, { name: "Autres", slug: "autres" }));
    expect(steps.map((step) => step.key)).toEqual(["category", "brand", "model", "condition", "color"]);
    expect(journeyProgress(steps).position).toBe(3);
  });
});

describe("un PC ou une tablette (visionneuse des variantes, 05/12)", () => {
  const laptop: JourneyInput = { ...base, hasColors: false, byVariant: true, condition: "new", current: "color" };

  it("finit par l'étape « Votre appareil » après l'état, avec ou sans couleurs", () => {
    for (const input of [laptop, { ...laptop, hasColors: true }]) {
      expect(journeySteps(input).map((step) => step.label)).toEqual(["Catégorie", "Marque et série", "Modèle", "État", "Votre appareil"]);
      expect(journeySteps(input).at(-1)?.href).toBe("/produits/p30-pro/couleurs?etat=neuf");
    }
  });

  it("a un titre qui ne parle pas de couleur", () => {
    expect(journeyTitle("color", journeySteps(laptop))).toBe("Choisissez votre appareil");
    expect(journeyTitle("color", journeySteps({ ...base, current: "color" }))).toBe("Choisissez la couleur et l'offre");
  });

  it("le dit dès la page de la série d'une tablette", () => {
    const poster = { name: "iPad", slug: "ipad", category: { name: "Tablettes", slug: "tablettes" }, brand: { name: "Apple", slug: "apple" }, models: [] };
    expect(journeySteps(seriesJourney(poster, "tablet")).at(-1)?.label).toBe("Votre appareil");
    expect(journeySteps(seriesJourney(poster, "phone")).at(-1)?.label).toBe("Couleur et offres");
  });
});

// Les accessoires (19/12) : Catégorie, Type, Article.
describe("accessoryJourney", () => {
  const category = { name: "Accessoires", slug: "accessoires" };
  const chargers = { name: "Chargeurs", slug: "chargeurs" };

  it("sans type choisi : étape 2 sur 3, retour à la boutique", () => {
    const steps = accessoryJourney(category, null, 4);
    expect(steps.map((step) => step.label)).toEqual(["Catégorie", "Type", "Article"]);
    expect(steps.map((step) => step.status)).toEqual(["done", "current", "todo"]);
    expect(journeyProgress(steps).kicker).toBe("ÉTAPE 2 SUR 3");
    expect(journeyBackHref(steps)).toBe("/boutique");
  });

  it("dans un type : étape 3 sur 3, retour vers les types", () => {
    const steps = accessoryJourney(category, chargers, 4);
    expect(steps.map((step) => step.value)).toEqual(["Accessoires", "Chargeurs", "À choisir"]);
    expect(journeyProgress(steps).kicker).toBe("ÉTAPE 3 SUR 3");
    expect(journeyBackHref(steps)).toBe("/boutique/accessoires");
  });

  it("un seul type : pas d'étape Type", () => {
    const steps = accessoryJourney(category, null, 1);
    expect(steps.map((step) => step.key)).toEqual(["category", "article"]);
    expect(journeyBackHref(steps)).toBe("/boutique");
  });
});
