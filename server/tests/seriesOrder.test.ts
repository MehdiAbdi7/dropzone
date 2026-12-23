import { describe, expect, it } from "vitest";
import { seriesRange, sortSeries } from "../src/modules/series/seriesOrder.js";

const order = (list: [string, ...number[]][]) => sortSeries(list, ([name, ...years]) => ({ name, years })).map(([name]) => name);

describe("l'ordre des séries d'une marque", () => {
  it("met la gamme principale au complet, puis les autres", () => {
    expect(order([["Galaxy A", 2022, 2025], ["Galaxy S24", 2024], ["Galaxy XCover", 2024], ["Galaxy S26", 2026], ["Galaxy S25", 2025]])).toEqual([
      "Galaxy S26",
      "Galaxy S25",
      "Galaxy S24",
      "Galaxy A",
      "Galaxy XCover",
    ]);
  });

  it("garde l'iPhone X avec les numérotés, et l'iPhone SE après eux", () => {
    expect(order([["iPhone SE", 2020, 2022], ["iPhone X", 2017, 2018], ["iPhone 13", 2021], ["iPhone 14", 2022], ["iPhone 11", 2019]])).toEqual([
      "iPhone 14",
      "iPhone 13",
      "iPhone 11",
      "iPhone X",
      "iPhone SE",
    ]);
  });

  it("garde l'ordre des dates quand chaque série est seule dans sa gamme", () => {
    expect(order([["ThinkPad", 2020], ["LOQ", 2024], ["Legion", 2023]])).toEqual(["LOQ", "Legion", "ThinkPad"]);
  });

  it("ne prend pas toute lettre X pour un numéro", () => {
    expect(["iPhone XR", "Galaxy XCover", "XPS", "Vivo X200"].map(seriesRange)).toEqual(["iphone", "galaxy xcover", "xps", "vivo x"]);
  });
});
