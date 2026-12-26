import { describe, expect, it } from "vitest";
import { centeredAt, hiddenSides } from "./scrollRow";

describe("hiddenSides", () => {
  it("ne dit rien quand tout tient, même à un pixel près", () => {
    expect(hiddenSides({ scrollLeft: 0, scrollWidth: 300, clientWidth: 300 })).toBe("");
    expect(hiddenSides({ scrollLeft: 0, scrollWidth: 301, clientWidth: 300 })).toBe("");
  });

  it("dit de quel côté il en reste : au début, au milieu, à la fin", () => {
    const at = (scrollLeft: number) => hiddenSides({ scrollLeft, scrollWidth: 500, clientWidth: 300 });
    expect([at(0), at(100), at(200)]).toEqual(["end", "start end", "start"]);
    // Un écran zoomé s'arrête entre deux pixels ; l'iPhone tire la rangée un peu trop loin.
    expect([at(199.4), at(-12), at(212)]).toEqual(["start", "end", "start"]);
  });
});

describe("centeredAt", () => {
  it("met la puce choisie au milieu de la rangée", () => {
    expect(centeredAt({ left: 400, width: 100 }, { left: 20, width: 300 })).toBe(280);
  });
});
