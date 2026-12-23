import { describe, expect, it } from "vitest";
import { NO_SCAN, scanKey } from "./scan";

// Tape des touches à `gap` millisecondes d'écart, puis « Entrée », et rend les lectures du code.
function type(keys: [key: string, code: string][], gap = 10) {
  let scan = NO_SCAN;
  let time = 1000;
  for (const [key, code] of keys) scan = scanKey(scan, key, code, (time += gap)).scan;
  return scanKey(scan, "Enter", "Enter", time + gap).codes;
}

describe("la douchette", () => {
  it("lit un code tapé très vite, pas une saisie à la main", () => {
    const keys: [string, string][] = [["S", "KeyS"], ["K", "KeyK"], ["-", "Minus"], ["4", "Digit4"], ["2", "Digit2"]];
    expect(type(keys)).toEqual(["SK-42"]);
    expect(type(keys, 200)).toBeUndefined();
  });

  it("sur un clavier français avec une douchette réglée en américain, propose la lecture américaine", () => {
    // « SMA1 » : le M arrive « , », le A arrive « Q », le 1 arrive « & ».
    expect(type([["S", "KeyS"], [",", "KeyM"], ["Q", "KeyA"], ["&", "Digit1"]])).toEqual(["SMQ1", "SMA1"]);
  });

  it("ignore un code trop court et la touche Majuscule", () => {
    expect(type([["1", "Digit1"], ["2", "Digit2"]])).toBeUndefined();
    expect(type([["Shift", "ShiftLeft"], ["A", "KeyA"], ["B", "KeyB"], ["C", "KeyC"], ["D", "KeyD"]])).toEqual(["ABCD"]);
  });
});

describe("la douchette, selon son réglage", () => {
  const code: [string, string][] = [["S", "KeyS"], ["K", "KeyK"], ["4", "Digit4"], ["2", "Digit2"]];

  it("accepte aussi « Tab » comme fin de code", () => {
    let scan = NO_SCAN;
    let time = 1000;
    for (const [key, at] of code) scan = scanKey(scan, key, at, (time += 10)).scan;
    expect(scanKey(scan, "Tab", "Tab", time + 10).codes).toEqual(["SK42"]);
  });

  it("laisse « Tab » à la page quand rien n'a été scanné", () => {
    expect(scanKey(NO_SCAN, "Tab", "Tab", 1000).codes).toBeUndefined();
  });
});
