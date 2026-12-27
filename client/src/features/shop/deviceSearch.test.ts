import { describe, expect, it } from "vitest";
import type { BrandSeries, DeviceOffer, SeriesDevice, SeriesSummary } from "@/types/api";
import { availableIn, allDevices, appliedFilters, brandOptions, changeSearch, conditionFrom, countDevices, findDevices, hasCondition, hasUsages, isSoldOut, nearestPrice, needFrom, nextSearch, emptySeriesTitle, NO_NEED, offerHref, ordersOf, searchQuery, seriesOptions, settle, usageCounts } from "./deviceSearch";
import type { Order } from "./results";

const used = (price: number, reference = `R-${price}`, options = {}): DeviceOffer => ({ condition: "refurbished", price, reference, options });
const fresh = (price: number, reference = `N-${price}`, options = {}): DeviceOffer => ({ condition: "new", price, reference, options });
const device = (name: string, usage: string | undefined, ...offers: DeviceOffer[]): SeriesDevice => ({ name, slug: name.toLowerCase(), maker: "Test", image: null, ...(usage ? { usage } : {}), offers });
const series = (name: string, devices?: SeriesDevice[]) => ({ name, slug: name, devices }) as unknown as SeriesSummary;

// Pavilion : un PC gaming cher ET un PC de bureau pas cher dans la même série (le vrai cas qui trompait l'ancien filtre).
const groups: BrandSeries[] = [
  { brand: { name: "MacBook", slug: "macbook", logoUrl: null }, series: [series("Air", [device("Air", "Léger et autonome", used(90_000), fresh(210_000))])] },
  {
    brand: { name: "HP", slug: "hp", logoUrl: null },
    series: [series("Pavilion", [device("Pavilion-Gaming", "Gaming", used(130_000)), device("Pavilion-15", "Études et bureautique", used(70_000))]), series("Omen", [device("Omen", "Gaming", used(110_000), used(180_000))])],
  },
  { brand: { name: "Lenovo", slug: "lenovo", logoUrl: null }, series: [series("Legion", [device("Legion", "Gaming", fresh(120_000))])] },
];
const others = [{ name: "Inconnu", slug: "inconnu", image: null, newFrom: null, refurbishedFrom: 60_000 }];
const all = allDevices(groups, []);
const names = (list: { name: string }[]) => list.map((one) => one.name);
const lines = (options: { label: string; detail: string }[]) => options.map((option) => [option.label, option.detail]);
const none = { ...NO_NEED, available: false, brand: null as string | null };
const usages = (search: Parameters<typeof usageCounts>[1]) => usageCounts(all, search).map(({ short, count }) => [short, count]);

describe("la recherche par usage et budget", () => {
  it("juge l'appareil, pas sa série : l'usage et le prix doivent être ceux du même PC", () => {
    expect(names(findDevices(all, { ...none, usage: "gaming", budget: { min: 50_000, max: 100_000 } }))).toEqual([]);
    expect(names(findDevices(all, { ...none, usage: "etudes-et-bureautique", budget: { min: 50_000, max: 100_000 } }))).toEqual(["Pavilion-15"]);
  });

  it("mélange les marques, de la plus chère à la moins chère", () => {
    expect(names(findDevices(all, { ...none, usage: "gaming" }))).toEqual(["Pavilion-Gaming", "Legion", "Omen"]);
    expect(names(findDevices(all, { ...none, usage: "gaming", brand: "hp" }))).toEqual(["Pavilion-Gaming", "Omen"]);
  });

  it("ne garde que les offres dans le budget, et range sur elles", () => {
    const found = findDevices(all, { ...none, budget: { min: 150_000, max: null } });
    expect(found.map((one) => [one.name, one.offers.map((offer) => offer.price)])).toEqual([
      ["Air", [210_000]],
      ["Omen", [180_000]],
    ]);
  });

  it("compte les produits sans marque pour un budget, jamais pour un usage", () => {
    const withOthers = allDevices(groups, others);
    expect(names(findDevices(withOthers, { ...none, budget: { min: null, max: 75_000 } }))).toEqual(["Pavilion-15", "Inconnu"]);
    expect(names(findDevices(withOthers, { ...none, usage: "etudes-et-bureautique" }))).toEqual(["Pavilion-15"]);
  });

  it("une API pas encore à jour ne donne aucun appareil : ni usage ni résultat", () => {
    const old = allDevices([{ ...groups[0], series: [series("Air")] }], []);
    expect(old).toEqual([]);
    expect(hasUsages(old)).toBe(false);
    expect(hasUsages(all)).toBe(true);
  });

  it("rend « Toutes les marques » quand la marque choisie n'a rien", () => {
    expect(settle(all, { ...none, usage: "gaming", brand: "macbook" }).brand).toBeNull();
    expect(settle(all, { ...none, usage: "gaming", brand: "hp" }).brand).toBe("hp");
    expect(settle(all, { ...none, usage: "gaming" }).brand).toBeNull();
  });
});

describe("neuf scellé, occasion ou les deux", () => {
  it("ne garde que les offres de cet état, prix compris", () => {
    expect(findDevices(all, { ...none, condition: "new" }).map((one) => [one.name, one.offers.map((offer) => offer.price)])).toEqual([
      ["Air", [210_000]],
      ["Legion", [120_000]],
    ]);
    // L'état et le prix sont ceux de la même offre : le Air à 90 000 est une occasion, le neuf en vaut 210 000.
    expect(findDevices(all, { ...none, condition: "new", budget: { min: null, max: 100_000 } })).toEqual([]);
  });

  it("s'écrit dans l'adresse", () => {
    expect(searchQuery({ ...NO_NEED, condition: "refurbished", usage: "gaming", budget: { min: null, max: 80_000 } })).toBe("etat=occasion&usage=gaming&max=80000");
    expect(searchQuery(NO_NEED)).toBe("");
    expect([conditionFrom("neuf"), conditionFrom("occasion"), conditionFrom("tous"), conditionFrom("autre"), conditionFrom(null)]).toEqual(["new", "refurbished", null, null, null]);
  });

  it("enlever le dernier filtre laisse tous les produits à l'écran, quel que soit ce filtre", () => {
    const filters = [{ condition: "new" as const }, { usage: "gaming" }, { budget: { min: null, max: 80_000 } }, { order: "name" as const }];
    for (const filter of filters) {
      const search = { ...none, ...filter };
      const [{ without }] = appliedFilters(search);
      expect(changeSearch(search, without)).toEqual(none);
    }
  });

  it("change les nombres des autres listes, et n'est pas proposé quand il n'a rien", () => {
    expect(usages({ ...none, condition: "new" })).toEqual([["Études", 0], ["Gaming", 1], ["Léger", 1]]);
    expect(lines(brandOptions(groups, all, { ...none, condition: "new" })).map(([label]) => label)).toEqual(["Toutes les marques", "MacBook", "Lenovo"]);
    expect(hasCondition(all, { ...none, usage: "etudes-et-bureautique" }, "new")).toBe(false);
    expect(hasCondition(all, { ...none, usage: "etudes-et-bureautique" }, "refurbished")).toBe(true);
  });

  it("choisi, l'appareil n'a plus que ses offres dans cet état, et garde tout son stock à côté", () => {
    const air = findDevices(all, { ...none, condition: "new" }).find((one) => one.name === "Air");
    expect(air?.offers.map((offer) => offer.price)).toEqual([210_000]);
    expect(air?.stock.map((offer) => offer.price)).toEqual([90_000, 210_000]);
  });
});

describe("la série d'une marque", () => {
  const hp = { ...none, brand: "hp" };

  it("ne garde que ses appareils, et se cumule avec le reste", () => {
    expect(names(findDevices(all, { ...hp, series: "Pavilion" }))).toEqual(["Pavilion-Gaming", "Pavilion-15"]);
    expect(names(findDevices(all, { ...hp, series: "Pavilion", usage: "gaming" }))).toEqual(["Pavilion-Gaming"]);
  });

  it("ne propose rien sans marque, puis les seules séries de cette marque qui ont un résultat", () => {
    expect(seriesOptions(groups, all, none)).toEqual([]);
    expect(lines(seriesOptions(groups, all, hp))).toEqual([["Toutes les séries", "3"], ["Pavilion", "2"], ["Omen", "1"]]);
    expect(lines(seriesOptions(groups, all, { ...hp, usage: "etudes-et-bureautique", series: "Pavilion" }))).toEqual([["Toutes les séries", "1"], ["Pavilion", "1"]]);
  });

  it("changer de marque l'enlève ; changer autre chose la garde", () => {
    const search = { ...hp, series: "Pavilion" };
    expect(changeSearch(search, { brand: "lenovo" })).toEqual({ ...hp, brand: "lenovo" });
    expect(changeSearch(search, { brand: null })).toEqual({ ...hp, brand: null });
    expect(changeSearch(search, { usage: "gaming" }).series).toBe("Pavilion");
  });

  it("garde la série choisie sans résultat ; une série qui n'est pas de la marque s'efface", () => {
    const empty = { ...hp, series: "Omen", usage: "etudes-et-bureautique" as const };
    expect(settle(all, empty)).toEqual(empty);
    expect(settle(all, { ...hp, series: "Air", usage: "etudes-et-bureautique" })).toEqual({ ...hp, usage: "etudes-et-bureautique" });
    // Une adresse recopiée sans sa marque.
    expect(settle(all, { ...none, series: "Pavilion" })).toEqual(none);
  });

  it("ne change pas les nombres des marques et des usages", () => {
    const search = { ...hp, series: "Omen" };
    expect(brandOptions(groups, all, search)).toEqual(brandOptions(groups, all, hp));
    expect(usages(search)).toEqual(usages(hp));
  });
});

describe("les filtres en cours", () => {
  it("dit chacun d'eux, et comment l'enlever sans toucher aux autres", () => {
    const search = { ...none, condition: "refurbished" as const, usage: "gaming", budget: { min: null, max: 80_000 }, order: "name" as const };
    const usageList = [{ slug: "gaming", label: "Gaming", short: "Gaming" }];
    const applied = appliedFilters(search, undefined, usageList);
    expect(applied.map(({ label }) => label)).toEqual(["Occasion", "Gaming", expect.stringContaining("80"), "A à Z"]);
    expect(applied.map(({ without }) => appliedFilters({ ...search, ...without }).length)).toEqual([3, 3, 3, 3]);
    expect(appliedFilters(none)).toEqual([]);
    expect(appliedFilters({ ...none, order: "price-desc" })).toEqual([]);
  });
});

// 25/12, demande de Mehdi : le modèle dit dans quel état on l'a.
describe("availableIn", () => {
  const model = (...states: ("new" | "refurbished")[]) => availableIn({ stock: states.map((condition) => ({ condition, price: 1, options: {} })) });

  it("neuf, occasion, ou les deux ; épuisé, rien", () => {
    expect(model("new", "new")).toBe("Disponible en neuf");
    expect(model("refurbished")).toBe("Disponible en occasion");
    expect(model("refurbished", "new")).toBe("Disponible en neuf et en occasion");
    expect(model()).toBeNull();
  });
});

describe("l'ordre des résultats", () => {
  const cards = (search: { order?: Order }) => findDevices(all, { ...none, ...search }).map((one) => one.offers[0].price);

  it("va du plus cher au moins cher au départ, ou l'inverse", () => {
    const rising = cards({ order: "price" });
    expect(rising).toEqual([...rising].sort((a, b) => a - b));
    // Air, 90 000 en occasion et 210 000 en neuf : en descendant, son neuf le met en tête.
    expect(cards({})).toEqual([90_000, 130_000, 120_000, 110_000, 70_000]);
    expect(cards({ order: "price-desc" })).toEqual(cards({}));
  });

  it("neuf et occasion ensemble : le plus haut des deux prix en descendant, le plus bas en montant", () => {
    const pcs = allDevices([{ ...groups[0], series: [series("PC", [device("Seul", "Gaming", fresh(340)), device("Double", "Gaming", used(299), fresh(380), fresh(900)), device("Bas", "Gaming", used(100), fresh(310))])] }], []);
    const order = (search: { order?: Order; condition?: "new" | "refurbished" }) => names(findDevices(pcs, { ...none, ...search }));
    expect(order({})).toEqual(["Double", "Seul", "Bas"]);
    expect(order({ order: "price" })).toEqual(["Bas", "Double", "Seul"]);
    // Un seul état : un seul prix sur la carte.
    expect(order({ condition: "refurbished" })).toEqual(["Double", "Bas"]);
    // Le neuf à 380 000 sort du budget : l'occasion range la carte.
    expect(names(findDevices(pcs, { ...none, budget: { min: null, max: 345 } }))).toEqual(["Seul", "Bas", "Double"]);
  });

  it("un téléphone se range sur les couleurs qu'il montre en arrivant, une par état", () => {
    const colored = (name: string, ...offers: DeviceOffer[]) => ({ ...device(name, undefined, ...offers), colors: [{ name: "Noir" }, { name: "Rose" }] });
    const phones = allDevices([{ ...groups[0], series: [series("iPhone", [colored("Une chacun", used(170, "a", { Couleur: "Noir" }), fresh(400, "b", { Couleur: "Rose" })), colored("Les deux", used(180, "c", { Couleur: "Noir" }), fresh(250, "d", { Couleur: "Noir" }))])] }], []);
    // « Une chacun » s'ouvre sur son neuf rose (400) et sur son occasion noire (170) : le plus haut et le plus bas prix à la fois.
    expect(names(findDevices(phones, none))).toEqual(["Une chacun", "Les deux"]);
    expect(names(findDevices(phones, { ...none, order: "price" }))).toEqual(["Une chacun", "Les deux"]);
  });

  it("une tablette n'a pas de ronds : toutes ses couleurs comptent pour la ranger", () => {
    const colored = (name: string, ...offers: DeviceOffer[]) => ({ ...device(name, undefined, ...offers), colors: [{ name: "Noir" }, { name: "Rose" }] });
    const groupsOf = [{ ...groups[0], series: [series("Tab", [colored("Noir seul", used(199, "a", { Couleur: "Noir" }), fresh(400, "b", { Couleur: "Rose" })), colored("Les deux", used(180, "c", { Couleur: "Noir" }), fresh(250, "d", { Couleur: "Noir" }))])] }];
    expect(names(findDevices(allDevices(groupsOf, [], "tablet"), none))).toEqual(["Noir seul", "Les deux"]);
  });

  it("ne choisit ni marque ni série à l'arrivée ; la marque choisie commence par sa meilleure série", () => {
    expect(settle(all, { ...NO_NEED, brand: null })).toEqual({ ...NO_NEED, brand: null });
    const macs: BrandSeries[] = [{ ...groups[0], series: [series("MacBook Air", [device("MacBook Air 15 pouces M4", undefined, used(9))]), series("MacBook Pro", [device("MacBook Pro 14 pouces M4", undefined)])] }, groups[2]];
    expect(names(findDevices(allDevices(macs, [], "laptop"), { ...none, brand: "macbook" }))).toEqual(["MacBook Pro 14 pouces M4", "MacBook Air 15 pouces M4"]);
  });

  it("ouvre la marque demandée sur toutes ses séries, même par un ancien lien `?serie=toutes`", () => {
    expect(settle(all, { ...NO_NEED, brand: "hp" })).toEqual({ ...NO_NEED, brand: "hp" });
    expect(settle(all, { ...NO_NEED, brand: "hp", series: "toutes" })).toEqual({ ...NO_NEED, brand: "hp" });
    expect(settle(all, { ...NO_NEED, brand: "hp", series: "Omen" }).series).toBe("Omen");
  });

  it("range par nom dans les deux sens, les nombres comme des nombres", () => {
    const phones = allDevices([{ ...groups[0], series: [series("iPhone", [device("iPhone 10", undefined, used(3)), device("iPhone 9", undefined, used(9)), device("iPhone SE", undefined, used(1))])] }], []);
    const names = (order: Order) => findDevices(phones, { ...none, order }).map((one) => one.name);
    expect(names("name")).toEqual(["iPhone 9", "iPhone 10", "iPhone SE"]);
    expect(names("name-desc")).toEqual(["iPhone SE", "iPhone 10", "iPhone 9"]);
  });

  it("s'écrit dans l'adresse", () => {
    expect(searchQuery({ ...NO_NEED, usage: "gaming", order: "price-desc" })).toBe("usage=gaming&tri=decroissant");
    expect(searchQuery({ ...NO_NEED, usage: "gaming", order: "name" })).toBe("usage=gaming&tri=a-z");
    expect(searchQuery({ ...NO_NEED, order: "name-desc" })).toBe("tri=z-a");
  });

  it("toute la recherche se relit dans son adresse ; une adresse sans filtre (une autre catégorie) repart de zéro", () => {
    const need = { condition: "refurbished" as const, usage: "gaming", budget: { min: 100_000, max: 200_000 }, series: "Pavilion", order: "name" as const, available: true };
    expect(needFrom(new URLSearchParams(searchQuery(need, 3)))).toEqual(need);
    expect(searchQuery(need, 3)).toContain("page=3");
    expect(searchQuery(need)).not.toContain("page");
    expect(needFrom(new URLSearchParams())).toEqual(NO_NEED);
  });
});

describe("les listes de la recherche", () => {
  it("ne propose que les marques qui ont un résultat, « Toutes les marques » en premier", () => {
    expect(lines(brandOptions(groups, all, { ...none, usage: "gaming", brand: "hp" }))).toEqual([
      ["Toutes les marques", "3"],
      ["HP", "2"],
      ["Lenovo", "1"],
    ]);
    expect(lines(brandOptions(groups, allDevices(groups, others), { ...none, budget: { min: null, max: 75_000 } })).at(-1)).toEqual(["Autres", "1"]);
  });

  it("compte chaque usage toutes marques ensemble, dans le budget choisi", () => {
    expect(usages({ ...none, brand: "hp", budget: { min: null, max: 125_000 } })).toEqual([["Études", 1], ["Gaming", 2], ["Léger", 1]]);
  });

  it("annonce pour un budget ce qu'on verra, la marque choisie comprise si elle a de quoi", () => {
    expect(countDevices(all, { ...none, brand: "hp", budget: { min: 100_000, max: 200_000 } })).toBe(2);
    // MacBook n'a rien entre 100 000 et 200 000 : la page passera à toutes les marques.
    expect(countDevices(all, { ...none, brand: "macbook", budget: { min: 100_000, max: 200_000 } })).toBe(3);
  });

  it("donne le prix le plus proche quand rien ne rentre", () => {
    expect(nearestPrice(all, { ...none, usage: "gaming", budget: { min: 50_000, max: 100_000 } })).toBe(110_000);
    expect(nearestPrice(all, { ...none, usage: "3d-et-architecture", budget: { min: 50_000, max: 100_000 } })).toBeNull();
  });
});

describe("le lien d'une offre", () => {
  it("ouvre la fiche sur cet appareil, dans son état et sa couleur", () => {
    expect(offerHref("omen", used(180_000))).toBe("/produits/omen/couleurs?etat=occasion&variante=R-180000");
    expect(offerHref("s24", fresh(150_000, "N1", { Couleur: "Gris titane" }))).toBe("/produits/s24/couleurs?etat=neuf&couleur=Gris+titane&variante=N1");
  });

  it("sans référence (produit sans marque), la fiche dans son état", () => {
    expect(offerHref("inconnu", { condition: "new", price: 1, options: {} })).toBe("/produits/inconnu/couleurs?etat=neuf");
  });
});

describe("le tri par gamme, au départ d'une marque", () => {
  const one = (slug: string, name: string, price: number) => device(name, undefined, fresh(price, slug));
  const catalogue = [{ ...groups[0], series: [series("iPhone 18", [one("a", "iPhone 18 Pro", 335), one("b", "iPhone 18 Pro Max", 395)]), series("iPhone 15", [one("c", "iPhone 15", 155), one("d", "iPhone 15 Plus", 179), one("e", "iPhone 15 Pro", 200), one("f", "iPhone 15 Pro Max", 195)])] }];
  const phones = allDevices(catalogue, [], "phone");

  const apple = { ...none, brand: "macbook" };

  it("sans marque, il n'est pas proposé : on part du prix décroissant", () => {
    expect(ordersOf(phones, null, null).map(({ value }) => value)).not.toContain("range");
    expect(ordersOf(phones, null, null)[0].value).toBe("price-desc");
    expect(names(findDevices(phones, none))).toEqual(["iPhone 18 Pro Max", "iPhone 18 Pro", "iPhone 15 Pro", "iPhone 15 Pro Max", "iPhone 15 Plus", "iPhone 15"]);
    // Une adresse qui le demande quand même retombe sur le prix décroissant.
    expect(names(findDevices(phones, { ...none, order: "range" }))).toEqual(names(findDevices(phones, none)));
  });

  it("avec une marque, il arrive choisi : série par série, du Pro Max au simple, même quand un prix dit le contraire", () => {
    expect(ordersOf(phones, "macbook", null)[0].value).toBe("range");
    expect(names(findDevices(phones, apple))).toEqual(["iPhone 18 Pro Max", "iPhone 18 Pro", "iPhone 15 Pro Max", "iPhone 15 Pro", "iPhone 15 Plus", "iPhone 15"]);
  });

  it("le prix décroissant reste au choix, et suit alors les prix", () => {
    expect(names(findDevices(phones, { ...apple, order: "price-desc" })).slice(2, 4)).toEqual(["iPhone 15 Pro", "iPhone 15 Pro Max"]);
    expect(appliedFilters({ ...apple, order: "price-desc" }, ordersOf(phones, "macbook", null)).map(({ label }) => label)).toEqual(["Prix décroissant"]);
  });

  it("avec un usage choisi, l'or passe d'abord, puis l'argent, puis le bronze", () => {
    const pc = (name: string, tier: string) => device(name, "Gaming", { ...used(100), usage: `Gaming : ${tier}` });
    // La série la mieux placée a le bronze : la gamme passe avant la série.
    const hp: BrandSeries[] = [{ ...groups[0], series: [series("Omen", [pc("Bronze", "entrée de gamme")]), series("Victus", [pc("Or", "haut de gamme"), pc("Argent", "milieu de gamme")])] }];
    const pcs = allDevices(hp, [], "laptop");
    expect(names(findDevices(pcs, { ...apple, usage: "gaming", order: "range" }))).toEqual(["Or", "Argent", "Bronze"]);
    // Sans or dans ce qui répond, l'argent ouvre la liste.
    expect(names(findDevices(pcs.filter((one) => one.name !== "Or"), { ...apple, usage: "gaming", order: "range" }))).toEqual(["Argent", "Bronze"]);
  });

  it("un usage sans gamme part du prix décroissant, « Par gamme » à côté ; à gamme égale le plus cher d'abord", () => {
    const pc = (name: string, price: number) => device(name, "Gaming", { ...used(price), usage: "Gaming : milieu de gamme" });
    const hp: BrandSeries[] = [{ ...groups[0], series: [series("Omen", [pc("Petit", 90)]), series("Victus", [pc("Grand", 300)])] }];
    const pcs = allDevices(hp, [], "laptop");
    expect(ordersOf(pcs, null, "gaming").map(({ value }) => value).slice(0, 2)).toEqual(["price-desc", "range"]);
    expect(ordersOf(pcs, "hp", "gaming")[0].value).toBe("price-desc");
    expect(ordersOf(pcs, null, "gaming.milieu")[0].value).toBe("range");
    expect(names(findDevices(pcs, { ...none, usage: "gaming", order: "range" }))).toEqual(["Grand", "Petit"]);
    expect(names(findDevices(pcs, { ...apple, usage: "gaming", order: "range" }))).toEqual(["Grand", "Petit"]);
    // Choisir un usage remet ce tri, même après en avoir choisi un autre.
    expect(changeSearch({ ...none, order: "name" }, { usage: "gaming" }).order).toBeNull();
  });

  it("changer de marque remet le tri de départ", () => {
    expect(changeSearch({ ...none, order: "price" }, { brand: "macbook" }).order).toBeNull();
    expect(changeSearch({ ...apple, order: "name" }, { brand: null }).order).toBeNull();
  });

  it("vaut aussi pour les PC, mais pas pour les produits sans marque", () => {
    expect(ordersOf(allDevices(groups, [], "laptop"), "hp", null)[0].value).toBe("range");
    expect(ordersOf(allDevices(groups, others, "laptop"), "autres", null)[0].value).toBe("price-desc");
  });
});

describe("un filtre changé sur les smartphones", () => {
  const catalogue = [{ ...groups[0], series: [series("S26", [device("S26", undefined, fresh(200))]), series("S25", [device("S25", undefined, fresh(150), used(100))]), series("S24", [device("S24", undefined, used(80))])] }];
  const phones = allDevices(catalogue, [], "phone");
  const chosen = { ...none, brand: "macbook", series: "S26" };

  it("garde la série choisie, même sans résultat, et le dit", () => {
    const next = nextSearch(phones, chosen, { condition: "refurbished" });
    expect([next.brand, next.series, findDevices(phones, next)]).toEqual(["macbook", "S26", []]);
    expect(seriesOptions(catalogue, phones, next).map(({ value, detail }) => [value, detail])).toContainEqual(["S26", "0"]);
    expect(emptySeriesTitle(next, "Galaxy S26")).toEqual({ title: "Pas d'occasion en Galaxy S26", accent: "pour le moment" });
  });

  it("ne choisit aucune série quand on prend une marque, et garde « Toutes les séries »", () => {
    expect(nextSearch(phones, none, { brand: "macbook" })).toEqual({ ...none, brand: "macbook" });
    expect(nextSearch(phones, { ...none, condition: "refurbished" }, { brand: "macbook" }).series).toBeNull();
    expect(nextSearch(phones, { ...chosen, series: null }, { condition: "refurbished" }).series).toBeNull();
    expect(nextSearch(phones, chosen, { series: null }).series).toBeNull();
  });
});

describe("un modèle qu'on n'a plus (la Boutique est aussi une vitrine)", () => {
  const phones: BrandSeries[] = [
    { brand: { name: "iPhone", slug: "iphone", logoUrl: null }, series: [series("iPhone 18", [device("iPhone 18 Pro Max", undefined)]), series("iPhone 17", [device("iPhone 17 Pro Max", undefined), device("iPhone 17 Pro", undefined, fresh(200_000)), device("iPhone 17", undefined, used(150_000))])] },
    { brand: { name: "Pixel", slug: "pixel", logoUrl: null }, series: [series("Pixel 10", [device("Pixel 10", undefined)])] },
  ];
  const list = allDevices(phones, [], "phone");

  it("garde sa place par gamme : le 17 Pro Max est le premier de sa série, même épuisé", () => {
    expect(names(findDevices(list, { ...none, brand: "iphone" }))).toEqual(["iPhone 18 Pro Max", "iPhone 17 Pro Max", "iPhone 17 Pro", "iPhone 17"]);
  });

  it("garde aussi sa place sur les PC, et à gamme égale : le stock et le prix ne comptent pas", () => {
    const airs: BrandSeries[] = [{ brand: { name: "MacBook", slug: "macbook", logoUrl: null }, series: [series("MacBook Air", [device("MacBook Air 13 pouces M2", undefined, used(150_000)), device("MacBook Air 13 pouces M4", undefined), device("MacBook Air 13 pouces M3", undefined, used(140_000))])] }];
    expect(names(findDevices(allDevices(airs, [], "laptop"), { ...none, brand: "macbook" }))).toEqual(["MacBook Air 13 pouces M4", "MacBook Air 13 pouces M3", "MacBook Air 13 pouces M2"]);
  });

  it("passe après ceux qu'on a dans les autres ordres", () => {
    for (const order of ["price", "price-desc", "name", "name-desc"] as const) {
      const found = findDevices(list, { ...none, order });
      expect(found.map(isSoldOut)).toEqual([false, false, true, true, true]);
    }
  });

  it("ne répond ni à un budget, ni à un état : on n'a rien à y vendre", () => {
    expect(names(findDevices(list, { ...none, condition: "new" }))).toEqual(["iPhone 17 Pro"]);
    expect(names(findDevices(list, { ...none, budget: { min: null, max: 160_000 } }))).toEqual(["iPhone 17"]);
  });

  it("garde une marque choisie, même toute épuisée", () => {
    expect(nextSearch(list, none, { brand: "pixel" })).toEqual({ ...none, brand: "pixel" });
  });

  it("garde sa marque et sa série dans les filtres", () => {
    expect(lines(brandOptions(phones, list, none))).toEqual([["Toutes les marques", "5"], ["iPhone", "4"], ["Pixel", "1"]]);
    expect(lines(seriesOptions(phones, list, { ...none, brand: "iphone" }))).toEqual([["Toutes les séries", "4"], ["iPhone 18", "1"], ["iPhone 17", "3"]]);
  });

  it("met la puce Max avant la Pro, puis la simple", () => {
    const pros: BrandSeries[] = [{ brand: { name: "MacBook", slug: "macbook", logoUrl: null }, series: [series("MacBook Pro", ["M4", "M4 Pro", "M4 Max", "M3 Max"].map((chip) => device(`MacBook Pro 16 pouces ${chip}`, undefined)))] }];
    expect(names(findDevices(allDevices(pros, [], "laptop"), { ...none, brand: "macbook" })).map((name) => name.slice(22))).toEqual(["M4 Max", "M4 Pro", "M4", "M3 Max"]);
  });

  it("montre d'abord la meilleure gamme d'une marque : MacBook Pro avant MacBook Air", () => {
    const macs: BrandSeries[] = [{ brand: { name: "MacBook", slug: "macbook", logoUrl: null }, series: [series("MacBook Air", [device("MacBook Air 13 pouces M4", "Léger et autonome", used(150_000))]), series("MacBook Pro", [device("MacBook Pro 14 pouces M4", "Création", used(250_000))])] }, groups[2]];
    const every = allDevices(macs, [], "laptop");
    expect(names(findDevices(every, nextSearch(every, none, { brand: "macbook" })))[0]).toBe("MacBook Pro 14 pouces M4");
    // Un usage que cette série n'a pas : tous les PC qui y répondent, comme le dit son nombre.
    const gaming = nextSearch(every, { ...none, brand: "macbook", series: "MacBook Pro" }, { usage: "gaming" });
    expect([gaming.brand, gaming.series, names(findDevices(every, gaming))]).toEqual([null, null, ["Legion"]]);
  });

  it("compte aussi un produit sans marque", () => {
    expect(names(findDevices(allDevices([], [{ ...others[0], refurbishedFrom: null }]), none))).toEqual(["Inconnu"]);
  });
});

describe("le bouton « Dispo » (26/12)", () => {
  const devices = [
    { name: "En stock", slug: "en-stock", image: null, brand: "a", series: null, maker: null, offers: [{ condition: "new" as const, price: 10, options: {} }] },
    { name: "Épuisé", slug: "epuise", image: null, brand: "a", series: null, maker: null, offers: [] },
  ];
  const names = (available: boolean) => findDevices(devices, { ...NO_NEED, brand: null, available }).map((device) => device.name);

  it("est allumé d'office : seuls les appareils en stock", () => {
    expect(needFrom(new URLSearchParams()).available).toBe(true);
    expect(names(true)).toEqual(["En stock"]);
  });

  it("éteint, tout se voit, et l'adresse le garde", () => {
    expect(names(false)).toEqual(["En stock", "Épuisé"]);
    expect(searchQuery({ ...NO_NEED, available: false })).toBe("dispo=0");
    expect(needFrom(new URLSearchParams("dispo=0")).available).toBe(false);
    expect(searchQuery(NO_NEED)).toBe("");
  });
});
