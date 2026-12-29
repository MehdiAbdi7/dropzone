import { describe, expect, it } from "vitest";
import type { ProductDetail, Variant } from "@/types/api";
import {
  alternatives,
  isAvailable,
  offerVariants,
  requestedVariant,
  startIndex,
  unitSummary,
  viewerColors,
  viewerSearch,
  withVariant,
  wrapIndex,
} from "./colorViewerRules";

const variant = (condition: Variant["condition"], color: string, stock: number, price: number): Variant =>
  ({ reference: `${condition}-${color}-${price}`, options: { Couleur: color }, price, stock, condition }) as unknown as Variant;

// Un P30 Pro : trois couleurs, seule Aurora a une occasion en stock (1 appareil, 32 000 DA) ;
// son neuf est à 0 ; Black a un neuf épuisé ; Breathing Crystal n'a aucune variante.
const product = {
  slug: "p30",
  colors: [
    { name: "Aurora", photoUrl: "https://res.cloudinary.com/x/image/upload/v1/a.webp" },
    { name: "Breathing Crystal", photoUrl: null },
    { name: "Black", photoUrl: "https://res.cloudinary.com/x/image/upload/v1/c.webp" },
  ],
  variants: [variant("refurbished", "Aurora", 1, 32000), variant("new", "Aurora", 0, 55000), variant("new", "Black", 0, 60000)],
} as unknown as ProductDetail;

const colors = viewerColors(product);
const [aurora, crystal, black] = colors;

describe("viewerColors", () => {
  it("garde toutes les couleurs du modèle, dans l'ordre, avec leur photo", () => {
    expect(colors.map((color) => [color.name, color.photoUrl])).toEqual([
      ["Aurora", "https://res.cloudinary.com/x/image/upload/v1/a.webp"],
      ["Breathing Crystal", null],
      ["Black", "https://res.cloudinary.com/x/image/upload/v1/c.webp"],
    ]);
  });

  it("compte les appareils, le stock et le prix le plus bas de chaque état", () => {
    expect(aurora.refurbished).toEqual({ count: 1, stock: 1, from: 32000 });
    expect(aurora.new).toBeNull();
  });

  it("ignore une variante en rupture et une couleur sans variante", () => {
    expect(black.new).toBeNull();
    expect(crystal.new).toBeNull();
    expect(crystal.refurbished).toBeNull();
  });

  it("prend le prix le plus bas et additionne le stock d'un neuf", () => {
    const two = {
      ...product,
      variants: [variant("new", "Aurora", 2, 56000), variant("new", "Aurora", 3, 54000)],
    } as unknown as ProductDetail;
    expect(viewerColors(two)[0].new).toEqual({ count: 1, stock: 5, from: 54000 });
  });

  it("compte un choix par stockage d'un neuf, et chaque appareil d'occasion", () => {
    const stored = (condition: Variant["condition"], storage: string, price: number) => ({ ...variant(condition, "Aurora", 1, price), options: { Couleur: "Aurora", Stockage: storage } });
    const mixed = { ...product, variants: [stored("new", "256 Go", 56000), stored("new", "512 Go", 60000), stored("refurbished", "256 Go", 30000), stored("refurbished", "256 Go", 31000)] } as unknown as ProductDetail;
    expect([viewerColors(mixed)[0].new?.count, viewerColors(mixed)[0].refurbished?.count]).toEqual([2, 2]);
  });
});

describe("isAvailable", () => {
  it("dit si la couleur est en stock dans l'état demandé", () => {
    expect(isAvailable(aurora, "refurbished")).toBe(true);
    expect(isAvailable(aurora, "new")).toBe(false);
  });

  it("sans état connu : disponible dans au moins un état", () => {
    expect(isAvailable(aurora, null)).toBe(true);
    expect(isAvailable(black, null)).toBe(false);
  });
});

describe("startIndex", () => {
  it("prend la couleur de l'adresse, même épuisée", () => {
    expect(startIndex(colors, "refurbished", { couleur: "Black" })).toBe(2);
    expect(startIndex(colors, "refurbished", { couleur: ["Black", "Aurora"] })).toBe(2);
  });

  it("lit encore les anciens liens `apercu`, après `couleur`", () => {
    expect(startIndex(colors, "refurbished", { preview: "Black" })).toBe(2);
    expect(startIndex(colors, "refurbished", { couleur: "Aurora", preview: "Black" })).toBe(0);
  });

  it("sans couleur, ou couleur inconnue : la première disponible dans l'état", () => {
    const list = viewerColors({
      ...product,
      variants: [variant("refurbished", "Black", 1, 30000)],
    } as unknown as ProductDetail);
    expect(startIndex(list, "refurbished", {})).toBe(2);
    expect(startIndex(list, "refurbished", { couleur: "Inconnue" })).toBe(2);
  });

  it("préfère une couleur qui a un appareil dans le budget, sans jamais rester sans couleur", () => {
    const list = viewerColors({
      ...product,
      variants: [variant("refurbished", "Aurora", 1, 90000), variant("refurbished", "Black", 1, 30000)],
    } as unknown as ProductDetail);
    expect(startIndex(list, "refurbished", {}, (name) => name === "Black")).toBe(2);
    expect(startIndex(list, "refurbished", { couleur: "Aurora" }, (name) => name === "Black")).toBe(0);
    expect(startIndex(list, "refurbished", {}, () => false)).toBe(0);
  });

  it("revient à 0 quand aucune couleur n'est disponible", () => {
    expect(startIndex(colors, "new", {})).toBe(0);
  });
});

describe("wrapIndex", () => {
  it("tourne en boucle dans les deux sens", () => {
    expect(wrapIndex(6, 5, 1)).toBe(0);
    expect(wrapIndex(6, 0, -1)).toBe(5);
    expect(wrapIndex(6, 2, 1)).toBe(3);
  });

  it("reste à 0 avec une seule couleur ou aucune", () => {
    expect(wrapIndex(1, 0, 1)).toBe(0);
    expect(wrapIndex(0, 0, 1)).toBe(0);
  });
});

describe("alternatives", () => {
  it("liste les couleurs disponibles autres que celle affichée", () => {
    expect(alternatives(colors, null, 1)).toEqual([{ name: "Aurora", index: 0 }]);
    expect(alternatives(colors, "refurbished", 0)).toEqual([]);
  });

  it("est vide quand aucune couleur n'est disponible dans l'état", () => {
    expect(alternatives(colors, "new", 0)).toEqual([]);
  });
});

// Un modèle de boutique : Noir a 2 neufs à 345 000 DA ; Argent a un neuf épuisé et une occasion à 250 000 DA.
const shop = {
  slug: "p30",
  colors: [
    { name: "Noir", photoUrl: null },
    { name: "Argent", photoUrl: null },
  ],
  variants: [variant("new", "Noir", 2, 345000), variant("new", "Argent", 0, 345000), variant("refurbished", "Argent", 1, 250000)],
} as unknown as ProductDetail;
const shopColors = viewerColors(shop);

describe("offerVariants", () => {
  it("rend les variantes en stock de la couleur dans l'état demandé", () => {
    expect(offerVariants(shop, "Noir", "new").map((one) => one.price)).toEqual([345000]);
    expect(offerVariants(shop, "Argent", "refurbished").map((one) => one.price)).toEqual([250000]);
  });

  it("ne rend rien pour un neuf épuisé ni pour un état absent de la couleur", () => {
    expect(offerVariants(shop, "Argent", "new")).toEqual([]);
    expect(offerVariants(shop, "Noir", "refurbished")).toEqual([]);
  });
});

describe("viewerSearch", () => {
  it("écrit l'état et la couleur ; `couleur` remplace l'ancien `apercu`", () => {
    expect(viewerSearch("apercu=Noir", "Noir", "new")).toBe("etat=neuf&couleur=Noir");
    expect(viewerSearch("couleur=Noir&etat=neuf", "Argent", "refurbished")).toBe("etat=occasion&couleur=Argent");
  });

  it("garde les autres paramètres et encode le nom de la couleur", () => {
    expect(viewerSearch("utm=1&apercu=Noir", "Noir", "new")).toBe("utm=1&etat=neuf&couleur=Noir");
    expect(viewerSearch("", "Bleu ciel", "new")).toBe("etat=neuf&couleur=Bleu+ciel");
  });

  it("enlève `variante` : une fois la visionneuse déplacée, le lien de la story ne doit plus viser cette variante", () => {
    expect(viewerSearch("couleur=Noir&etat=neuf&variante=new-Noir-345000", "Noir", "new")).toBe("etat=neuf&couleur=Noir");
  });
});

// Le lien de la story Instagram (26/11) : `variante` désigne l'exemplaire dont le client veut revoir la vidéo.
describe("requestedVariant", () => {
  it("rend la référence quand la couleur, l'état et la variante de l'adresse sont en stock", () => {
    expect(requestedVariant(shop, shopColors, "refurbished", { couleur: "Argent", variante: "refurbished-Argent-250000" })).toBe(
      "refurbished-Argent-250000",
    );
  });

  it("l'état choisi dans la visionneuse suffit, `etat` n'est pas nécessaire", () => {
    expect(requestedVariant(shop, shopColors, "new", { couleur: "Noir", variante: "new-Noir-345000" })).toBe("new-Noir-345000");
  });

  it("ignore une référence inconnu", () => {
    expect(requestedVariant(shop, shopColors, "new", { couleur: "Noir", variante: "inconnu" })).toBeNull();
  });

  it("ignore une variante en rupture (le neuf d'Argent est épuisé)", () => {
    expect(requestedVariant(shop, shopColors, "new", { couleur: "Argent", variante: "new-Argent-345000" })).toBeNull();
  });

  it("ignore la variante d'une autre couleur ou d'un autre état que ceux de l'adresse", () => {
    expect(requestedVariant(shop, shopColors, "new", { couleur: "Noir", variante: "refurbished-Argent-250000" })).toBeNull();
  });

  it("sans `variante` : null", () => {
    expect(requestedVariant(shop, shopColors, "new", { couleur: "Noir" })).toBeNull();
  });

  it("prend le première référence quand l'adresse en donne deux", () => {
    expect(requestedVariant(shop, shopColors, "new", { couleur: "Noir", variante: ["new-Noir-345000", "x"] })).toBe("new-Noir-345000");
  });
});

describe("withVariant", () => {
  it("ajoute la référence de la variante choisie à l'adresse des offres", () => {
    expect(withVariant("etat=occasion&couleur=Noir", "IPH-OCC-2")).toBe("etat=occasion&couleur=Noir&variante=IPH-OCC-2");
  });

  it("remplace la variante d'avant quand on en choisit une autre", () => {
    expect(withVariant("etat=occasion&couleur=Noir&variante=IPH-OCC-1", "IPH-OCC-2")).toBe(
      "etat=occasion&couleur=Noir&variante=IPH-OCC-2",
    );
  });

  it("disparait dès que la visionneuse bouge (viewerSearch retire la variante)", () => {
    expect(viewerSearch(withVariant("couleur=Noir&etat=occasion", "IPH-OCC-2"), "Noir", "refurbished")).toBe(
      "etat=occasion&couleur=Noir",
    );
  });
});

describe("unitSummary", () => {
  const unit = (over: Partial<Variant>) => ({ ...variant("refurbished", "Minuit", 1, 85000), ...over }) as Variant;

  it("un seul appareil : son stockage, son état, sa batterie et sa garantie", () => {
    expect(unitSummary([unit({ options: { Stockage: "128 Go" }, grade: 9, batteryHealth: 88, warrantyMonths: 3 })])).toBe(
      "128 Go · État\u00a09/10 · Batterie\u00a088\u00a0% · Garantie\u00a03\u00a0mois",
    );
  });

  it("plusieurs appareils : pas d'état ni de batterie, mais leur nombre", () => {
    const units = [unit({ options: { Stockage: "128 Go" }, grade: 9, warrantyMonths: 3 }), unit({ options: { Stockage: "256 Go" }, grade: 7, warrantyMonths: 6 })];
    expect(unitSummary(units)).toBe("128 Go ou 256 Go · 2 en stock");
  });

  it("n'invente rien quand une valeur manque", () => {
    expect(unitSummary([unit({ options: {}, grade: null, batteryHealth: null, warrantyMonths: null })])).toBe("");
  });
});
