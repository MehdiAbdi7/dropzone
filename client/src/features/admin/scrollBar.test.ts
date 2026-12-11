import { describe, expect, it } from "vitest";
import { scrollBar } from "./scrollBar";

describe("la barre de défilement", () => {
  it("ne se montre pas quand tout tient dans la zone, ni sur une zone cachée", () => {
    expect(scrollBar(0, 300, 300)).toBeNull();
    expect(scrollBar(0, 0, 0)).toBeNull();
  });

  it("montre la part visible, au début puis à la fin, sans sortir de la zone", () => {
    expect(scrollBar(0, 600, 300, 10)).toEqual({ x: 10, width: 140 });
    expect(scrollBar(300, 600, 300, 10)).toEqual({ x: 150, width: 140 });
    // Le rebond d'iOS dépasse le bord : la barre reste à sa place.
    expect(scrollBar(-40, 600, 300, 10)).toEqual({ x: 10, width: 140 });
  });
});
