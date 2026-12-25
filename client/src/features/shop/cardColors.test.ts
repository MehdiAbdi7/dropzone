import { describe, expect, it } from "vitest";
import type { DeviceOffer } from "@/types/api";
import { type Budget, inBudget } from "./budget";
import { cardColors, sideOf, startColor, statesOf } from "./cardColors";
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
    expect(cardColors(phone([]), both).every(({ off }) => off)).toBe(true);
  });
});

describe("les ronds", () => {
  const crossed = (match: Match, states = both) => cardColors(match, states).filter(({ off }) => off).map(({ name }) => name);

  it("montrent toutes les couleurs du modèle, et barrent celles qu'on n'a pas", () => {
    expect(cardColors(phone(stock), both).map(({ name }) => name)).toEqual(["Noir", "Argent", "Glacier", "Burgundy"]);
    expect(crossed(phone(stock))).toEqual(["Glacier"]);
  });

  it("suivent l'état choisi : une couleur seulement neuve est barrée en occasion", () => {
    expect(crossed(phone(stock), ["refurbished"])).toEqual(["Argent", "Glacier", "Burgundy"]);
  });

  it("ne barrent pas une couleur en stock mais hors du budget", () => {
    expect(crossed(phone(stock, upTo(400_000)))).toEqual(["Glacier"]);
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
  const unit = (condition: DeviceOffer["condition"], price: number, options: Record<string, string>, battery?: number): DeviceOffer => ({ condition, price, reference: `V-${price}`, options: { Couleur: "Noir", ...options }, battery });
  const choices = (...units: DeviceOffer[]) => {
    const { byStorage, choices: list } = sideOf(phone(units), "Noir", units[0].condition);
    return [byStorage, list.map(({ label, offer: one }) => `${label} : ${one.price}`)];
  };

  it("un 256 et un 512 Go se choisissent sur la carte, chacun à son prix", () => {
    expect(choices(unit("new", 335_000, { Stockage: "256 Go", RAM: "12 Go" }), unit("new", 355_000, { Stockage: "512 Go", RAM: "12 Go" }))).toEqual([true, ["256 Go : 335000", "512 Go : 355000"]]);
    expect(choices(unit("refurbished", 99_000, { Stockage: "256 Go" }), unit("refurbished", 109_000, { Stockage: "512 Go" }))).toEqual([true, ["256 Go : 99000", "512 Go : 109000"]]);
  });

  it("deux occasions que rien ne distingue ne font qu'un choix ; à un autre prix, deux", () => {
    const one = unit("refurbished", 209_000, { Stockage: "512 Go" });
    expect(choices(one, { ...one, reference: "V-2" })).toEqual([false, [expect.stringContaining("209000")]]);
    expect(choices(one, { ...one, price: 215_000 })).toEqual([false, ["Variante 1 : 209000", "Variante 2 : 215000"]]);
  });

  it("deux neufs identiques à deux prix ne font qu'un choix, le moins cher", () => {
    expect(choices(unit("new", 112_000, { Stockage: "128 Go" }), unit("new", 120_000, { Stockage: "256 Go" }), unit("new", 127_000, { Stockage: "256 Go" }))).toEqual([true, ["128 Go : 112000", "256 Go : 120000"]]);
  });

  it("une seule variante : rien à choisir", () => {
    expect(choices(unit("new", 335_000, { Stockage: "256 Go" }))[0]).toBe(false);
  });
});
