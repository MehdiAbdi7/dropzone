import { describe, expect, it } from "vitest";
import type { DeviceOffer } from "@/types/api";
import { type Budget, inBudget } from "./budget";
import { cardColors, sideOf, sideStart, startColor, statesOf } from "./cardColors";
import type { Match } from "./deviceSearch";

const offer = (condition: DeviceOffer["condition"], price: number, color?: string): DeviceOffer => ({ condition, price, reference: `${condition}-${price}-${color}`, options: color ? { Couleur: color } : {} });
const upTo = (max: number): Budget => ({ min: null, max });
const phone = (stock: DeviceOffer[], budget: Budget | null = null): Match => ({
  name: "iPhone 18 Pro Max",
  slug: "iphone-18-pro-max",
  maker: "Apple",
  series: null, brand: "iphone",
  image: null,
  colors: [{ name: "Noir", image: "noir.webp" }, { name: "Argent" }, { name: "Glacier" }, { name: "Burgundy" }],
  stock,
  budget,
  offers: stock.filter(({ price }) => !budget || inBudget(price, budget)),
});
// Le vrai 18 Pro Max : neuf en trois couleurs, une seule occasion, noire. Glacier est épuisé.
const stock = [offer("refurbished", 380_000, "Noir"), offer("new", 395_000, "Argent"), offer("new", 395_000, "Noir"), offer("new", 405_000, "Burgundy")];
const both = statesOf(null);

describe("les états montrés", () => {
  it("un seul quand il est choisi, sinon le neuf à gauche et l'occasion à droite", () => {
    expect([statesOf("new"), statesOf("refurbished"), statesOf(null)]).toEqual([["new"], ["refurbished"], ["new", "refurbished"]]);
  });
});

describe("un modèle qu'on n'a plus", () => {
  it("montre sa première couleur, toutes ses couleurs barrées", () => {
    expect(startColor(phone([]))).toBe("Noir");
    expect(both.map((state) => sideStart(phone([]), state))).toEqual(["Noir", "Noir"]);
    expect(both.every((state) => cardColors(phone([]), state).every(({ off, count }) => off && count === 0))).toBe(true);
  });
});

// 25/12, demande de Mehdi : chaque côté a ses propres ronds, avec le nombre de variantes de chaque couleur.
describe("les ronds d'un état", () => {
  const crossed = (match: Match, state: DeviceOffer["condition"]) => cardColors(match, state).filter(({ off }) => off).map(({ name }) => name);

  it("montrent toutes les couleurs du modèle, et barrent celles qu'on n'a pas dans cet état", () => {
    expect(both.map((state) => cardColors(phone(stock), state).map(({ name }) => name))).toEqual([["Noir", "Argent", "Glacier", "Burgundy"], ["Noir", "Argent", "Glacier", "Burgundy"]]);
    expect(crossed(phone(stock), "new")).toEqual(["Glacier"]);
    expect(crossed(phone(stock), "refurbished")).toEqual(["Argent", "Glacier", "Burgundy"]);
  });

  it("ne barrent pas une couleur en stock mais hors du budget", () => {
    expect(crossed(phone(stock, upTo(400_000)), "new")).toEqual(["Glacier"]);
  });

  it("disent combien de variantes on a, comme sur la page du produit : deux occasions pareilles comptent pour deux", () => {
    const black = offer("refurbished", 390_000, "Noir");
    const match = phone([...stock, black, { ...black, reference: "la-meme" }]);
    expect(cardColors(match, "refurbished").map(({ count }) => count)).toEqual([3, 0, 0, 0]);
    expect(cardColors(match, "new").map(({ count }) => count)).toEqual([1, 1, 0, 1]);
  });

  // 29/12, remarque de Mehdi : « 2 » sur la pastille pour un seul choix de stockage sur la page du produit.
  it("comptent une fois deux arrivages du même neuf, comme le choix de la page", () => {
    const at = (price: number, storage: string): DeviceOffer => ({ condition: "new", price, reference: `${storage}-${price}`, options: { Couleur: "Noir", Stockage: storage } });
    const match = phone([at(228_000, "256 Go"), at(230_000, "256 Go")]);
    expect(cardColors(match, "new")[0].count).toBe(1);
    expect(sideOf(match, "Noir", "new").choices).toHaveLength(1);
    expect(cardColors(phone([at(228_000, "256 Go"), at(240_000, "512 Go")]), "new")[0].count).toBe(2);
  });

  // 25/12, remarque de Mehdi : l'iPhone 16e disait « 2 » à côté d'un seul prix, l'autre était hors du budget choisi.
  it("avec un budget, ne comptent que ce qui y rentre : le même nombre que le prix ; tout dépasse, on compte tout", () => {
    const match = (budget: Budget) => phone([offer("refurbished", 84_500, "Noir"), offer("refurbished", 112_000, "Noir")], budget);
    const seen = (budget: Budget) => [cardColors(match(budget), "refurbished")[0].count, sideOf(match(budget), "Noir", "refurbished").from];
    expect(seen({ min: 100_000, max: 200_000 })).toEqual([1, false]);
    expect(seen(upTo(200_000))).toEqual([2, true]);
    expect(seen(upTo(50_000))).toEqual([2, true]);
  });
});

describe("la couleur de départ de chaque côté", () => {
  it("est celle du modèle quand le côté l'a", () => {
    expect(both.map((state) => sideStart(phone(stock), state))).toEqual(["Noir", "Noir"]);
  });

  it("sinon une couleur qu'il a, pour ne pas s'ouvrir sur « Pas disponible »", () => {
    expect(both.map((state) => sideStart(phone([offer("new", 200_000, "Noir"), offer("refurbished", 150_000, "Argent")]), state))).toEqual(["Noir", "Argent"]);
  });

  // 25/12, demande de Mehdi : le « Dès » de la carte est le prix le plus bas du modèle, le tri par prix s'y fie.
  it("la moins chère de son état, même si une autre a aussi le neuf ; au même prix, celle du modèle", () => {
    const both = (cheap: number) => phone([offer("refurbished", cheap, "Argent"), offer("refurbished", 150_000, "Noir"), offer("new", 200_000, "Noir")]);
    expect(sideStart(both(100_000), "refurbished")).toBe("Argent");
    expect(sideStart(both(100_000), "new")).toBe("Noir");
    expect(sideStart(both(150_000), "refurbished")).toBe("Noir");
  });

  it("un côté qui n'a rien garde celle du modèle", () => {
    expect(sideStart(phone([offer("new", 200_000, "Burgundy")]), "refurbished")).toBe("Burgundy");
  });
});

describe("la couleur de départ", () => {
  it("est celle du prix qui range la carte, même si elle n'est pas la première", () => {
    expect(startColor(phone([offer("new", 390_000, "Burgundy"), offer("new", 395_000, "Noir")]))).toBe("Burgundy");
  });

  it("à prix égal, celle qu'on a dans les deux états, puis la première des ronds", () => {
    expect(startColor(phone([offer("new", 395_000, "Noir"), offer("new", 395_000, "Argent"), offer("refurbished", 395_000, "Argent")]))).toBe("Argent");
    expect(startColor(phone([offer("new", 395_000, "Burgundy"), offer("new", 395_000, "Noir")]))).toBe("Noir");
  });

  it("préfère la couleur qui a le neuf quand une occasion seule est moins chère (15 Pro)", () => {
    expect(startColor(phone([offer("refurbished", 150_000, "Argent"), offer("new", 200_000, "Noir")]))).toBe("Noir");
  });

  it("un appareil sans couleur n'en invente pas", () => {
    expect(startColor(phone([offer("new", 60_000)]))).toBeNull();
  });
});

describe("chaque côté de la carte", () => {
  const price = (match: Match, color: string | null) => both.map((state) => sideOf(match, color, state).choices[0]?.offer.price ?? null);

  it("a son prix, qui change avec la couleur", () => {
    expect(price(phone(stock), "Noir")).toEqual([395_000, 380_000]);
    expect(price(phone(stock), "Burgundy")).toEqual([405_000, null]);
    expect(price(phone(stock), "Glacier")).toEqual([null, null]);
  });

  it("sans stock dans cette couleur, dit dans laquelle on l'a", () => {
    expect(sideOf(phone(stock), "Burgundy", "refurbished")).toMatchObject({ choices: [], elsewhere: "Noir" });
    expect(sideOf(phone(stock.filter((one) => one.condition === "new")), "Noir", "refurbished")).toMatchObject({ choices: [], elsewhere: null });
  });

  it("quand cette autre couleur dépasse le budget, la propose quand même : on l'a", () => {
    expect(sideOf(phone(stock, { min: 390_000, max: null }), "Burgundy", "refurbished")).toMatchObject({ choices: [], elsewhere: "Noir" });
  });

  it("hors du budget, garde le vrai prix et le signale", () => {
    const match = phone(stock, upTo(390_000));
    expect(sideOf(match, "Noir", "new")).toMatchObject({ fits: false, choices: [{ offer: { price: 395_000 } }] });
    expect(sideOf(match, "Noir", "refurbished")).toMatchObject({ fits: true, choices: [{ offer: { price: 380_000 } }] });
  });

  it("un état écarté par le filtre n'est pas hors du budget pour autant", () => {
    const onlyUsed: Match = { ...phone(stock), offers: stock.filter((one) => one.condition === "refurbished") };
    expect(sideOf(onlyUsed, "Burgundy", "new")).toMatchObject({ fits: true, choices: [{ offer: { price: 405_000 } }] });
  });

  it("un appareil sans couleur montre quand même ses deux prix", () => {
    expect(price(phone([offer("refurbished", 40_000), offer("new", 60_000)]), null)).toEqual([60_000, 40_000]);
  });
});

describe("plusieurs variantes de la même couleur dans le même état", () => {
  const unit = (condition: DeviceOffer["condition"], price: number, options: Record<string, string>): DeviceOffer => ({ condition, price, reference: `V-${price}`, options: { Couleur: "Noir", ...options } });
  const choices = (...units: DeviceOffer[]) => {
    const { byStorage, choices: list } = sideOf(phone(units), "Noir", units[0].condition);
    return [byStorage, list.map(({ label, offer: one }) => `${label} : ${one.price}`)];
  };

  it("un 256 et un 512 Go se choisissent sur la carte, chacun à son prix", () => {
    expect(choices(unit("new", 335_000, { Stockage: "256 Go", RAM: "12 Go" }), unit("new", 355_000, { Stockage: "512 Go", RAM: "12 Go" }))).toEqual([true, ["256 Go : 335000", "512 Go : 355000"]]);
  });

  // 25/12, demande de Mehdi : le détail de chaque occasion est sur la fiche, la carte dit « Dès » et le prix le plus bas.
  it("des occasions ne se choisissent pas sur la carte : « Dès » la moins chère", () => {
    const side = (budget: Budget | null, ...prices: number[]) => {
      const { choices: list, from } = sideOf(phone(prices.map((price) => unit("refurbished", price, { Stockage: "256 Go" })), budget), "Noir", "refurbished");
      return [from, list.map(({ offer: one }) => one.price)];
    };
    expect(side(null, 215_000, 209_000)).toEqual([true, [209_000]]);
    expect(side(null, 209_000, 209_000)).toEqual([true, [209_000]]);
    expect(side(null, 209_000)).toEqual([false, [209_000]]);
    // Une seule dans le budget : son prix, sans « Dès ».
    expect(side(upTo(210_000), 209_000, 215_000)).toEqual([false, [209_000]]);
    expect(side(null)).toEqual([false, []]);
  });

  it("les stockages des occasions tiennent en une étiquette, du plus petit au plus grand", () => {
    const storage = (...storages: (string | undefined)[]) => sideOf(phone(storages.map((Stockage, index) => unit("refurbished", 50_000 + index, Stockage ? { Stockage } : {}))), "Noir", "refurbished").storage;
    expect([storage("256 Go"), storage("256 Go", "128 Go", "128 Go"), storage("1 To", "256 Go", "512 Go"), storage("128 Go", undefined)]).toEqual(["256 Go", "128 à 256 Go", "256 Go à 1 To", "128 Go"]);
    // Aucun ne le dit : la carte pose la question, le back-office la règle.
    expect(storage(undefined)).toBe("Stockage ?");
    // Un neuf se choisit : son stockage est celui de la variante choisie.
    expect(sideOf(phone([unit("new", 1, { Stockage: "256 Go" })]), "Noir", "new").storage).toBeNull();
  });

  it("deux neufs se choisissent sur la carte : pas de « Dès »", () => {
    expect(sideOf(phone([unit("new", 1, { Stockage: "256 Go" }), unit("new", 2, { Stockage: "512 Go" })]), "Noir", "new").from).toBe(false);
  });

  it("deux neufs identiques à deux prix ne font qu'un choix, le moins cher", () => {
    expect(choices(unit("new", 112_000, { Stockage: "128 Go" }), unit("new", 120_000, { Stockage: "256 Go" }), unit("new", 127_000, { Stockage: "256 Go" }))).toEqual([true, ["128 Go : 112000", "256 Go : 120000"]]);
  });

  it("une seule variante : rien à choisir", () => {
    expect(choices(unit("new", 335_000, { Stockage: "256 Go" }))[0]).toBe(false);
  });
});
