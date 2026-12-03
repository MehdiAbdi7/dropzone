import { describe, expect, it } from "vitest";
import { isCurrentPage } from "./pageRestart";

// Recliquer sur le lien de la page affichée la fait repartir du début (03/12, demande de Mehdi).
const here = "https://dz.test/suivi";

describe("isCurrentPage", () => {
  it("reconnaît le lien de la page affichée", () => {
    expect(isCurrentPage("https://dz.test/suivi", here)).toBe(true);
    expect(isCurrentPage("https://dz.test/suivi", `${here}#etapes`)).toBe(true);
    expect(isCurrentPage("https://dz.test/admin/commandes?type=pickup", "https://dz.test/admin/commandes?type=pickup")).toBe(true);
  });

  it("laisse naviguer un lien vers une autre page, d'autres choix ou un autre site", () => {
    expect(isCurrentPage("https://dz.test/boutique", here)).toBe(false);
    expect(isCurrentPage("https://dz.test/suivi?type=reparation", here)).toBe(false);
    expect(isCurrentPage("https://autre.test/suivi", here)).toBe(false);
  });

  // « /#categories » défile vers sa section (HashLink) : ce n'est pas un retour au début.
  it("laisse un lien vers une section de la page", () => {
    expect(isCurrentPage("https://dz.test/suivi#etapes", here)).toBe(false);
  });
});
