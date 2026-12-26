import { describe, expect, it } from "vitest";
import { cameraZoom } from "./cameraZoom";
import { shortSpecs } from "./shortSpecs";

describe("cameraZoom : les zooms d'un iPhone", () => {
  it("distingue deux modèles au même capteur de 48 Mpx", () => {
    expect(cameraZoom("iPhone 14 Pro")).toBe("Zoom ×3");
    expect(cameraZoom("iPhone 15")).toBe("Zoom ×2");
    expect(cameraZoom("iPhone 18 Pro Max")).toBe("Zoom ×8");
  });

  it("ne dit rien sans zoom, ni d’un autre téléphone", () => {
    expect(cameraZoom("iPhone 14")).toBeUndefined();
    expect(cameraZoom("Galaxy S24")).toBeUndefined();
    expect(cameraZoom("iPhone 99")).toBeUndefined();
  });

  it("prend la place du mot « Photo » sur la ligne courte", () => {
    expect(shortSpecs([["Appareil photo", "48 Mpx Fusion"]], "iPhone 15")).toEqual([{ key: "Appareil photo", label: "Zoom ×2", value: "48 Mpx" }]);
    expect(shortSpecs([["Appareil photo", "50 Mpx principal"]], "Galaxy S24")[0].label).toBe("Photo");
  });
});
