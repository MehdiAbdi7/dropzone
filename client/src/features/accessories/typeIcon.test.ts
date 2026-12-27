import { describe, expect, it } from "vitest";
import { DotsIcon, HeadphonesIcon, PlugIcon, ScreenGuardIcon } from "@/components/ui/icons";
import { typeIcon } from "./typeIcon";

describe("typeIcon", () => {
  it("reconnaît une sous-catégorie à son nom, avec ou sans accent", () => {
    expect([typeIcon("Ècouteurs sans fil"), typeIcon("Chargeurs"), typeIcon("Incassable Écran")]).toEqual([HeadphonesIcon, PlugIcon, ScreenGuardIcon]);
  });
  it("donne les points à un nom qu'il ne connaît pas : le gérant peut en ajouter", () => {
    expect(typeIcon("Trépieds")).toBe(DotsIcon);
  });
});
