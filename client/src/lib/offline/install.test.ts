import { describe, expect, it } from "vitest";
import { manualSteps } from "./install";

describe("manualSteps", () => {
  it("iPhone et iPad : le menu Partager de Safari", () => {
    expect(manualSteps("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1")).toContain("Partager");
    expect(manualSteps("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)")).toContain("Safari");
  });
  it("Android : le menu de Chrome", () => {
    expect(manualSteps("Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile")).toContain("Installer l'application");
  });
  it("ordinateur : l'icône de la barre d'adresse", () => {
    expect(manualSteps("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120")).toContain("barre d'adresse");
  });
});
