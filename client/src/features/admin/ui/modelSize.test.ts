import { describe, expect, it } from "vitest";
import { modelSize } from "./modelSize";

const phone = (brand: string, name: string, screen: string | null) => ({ brand, name, screen, kind: "phone" as const });
const MODELS = [phone("Apple", "iPhone 18 Pro", "6,3 pouces OLED"), phone("Apple", "iPhone 18 Pro Max", "6,9 pouces OLED"), phone("Honor", "Magic4 Lite", null)];

describe("la taille d'une photo au back-office", () => {
  it("montre un Pro Max plus grand qu'un Pro", () => {
    expect(modelSize(MODELS, "iPhone 18 Pro Max")).toBe(1);
    expect(modelSize(MODELS, "iPhone 18 Pro")).toBe(0.91);
  });
  it("retrouve le modèle avec sa marque devant, à la taille courante si l'écran n'est pas écrit", () => {
    expect(modelSize(MODELS, "Honor Magic4 Lite")).toBe(0.96);
  });
  it("laisse toute la place à un accessoire, et avant que la liste arrive", () => {
    expect(modelSize(MODELS, "Chargeur 20 W")).toBe(1);
    expect(modelSize(undefined, "iPhone 18 Pro")).toBe(1);
    expect(modelSize(MODELS, undefined)).toBe(1);
  });
});
