import { describe, expect, it } from "vitest";
import { STORE_INFO } from "@/config/storeInfo";
import { OLD_DEVICE_PATH, OLD_DEVICE_SCRIPT, oldDevicePage } from "./oldDevice";

// La page de secours des appareils trop anciens (03/12 : l'iPad mini 2, bloqué à iOS 12, n'affichait rien).
function run(window: object) {
  const visited: string[] = [];
  new Function("window", "location", OLD_DEVICE_SCRIPT)(window, { replace: (url: string) => visited.push(url) });
  return visited;
}

describe("le script de détection", () => {
  it("envoie vers la page de secours un navigateur qui ne lit pas @layer", () => {
    expect(run({})).toEqual([OLD_DEVICE_PATH]);
  });

  it("laisse un navigateur récent où il est", () => {
    expect(run({ CSSLayerBlockRule: function () {} })).toEqual([]);
  });

  it("n'écrit rien qu'un vieux navigateur ne sache lire", () => {
    expect(OLD_DEVICE_SCRIPT).not.toMatch(/=>|\?\.|\?\?|\b(const|let)\b|`/);
  });
});

describe("la page de secours", () => {
  const html = oldDevicePage();

  it("donne les deux numéros du magasin, qui s'appellent d'un toucher, et l'Instagram", () => {
    expect(html).toContain('href="tel:0795131917"');
    expect(html).toContain('href="tel:0550611257"');
    expect(html).toContain(STORE_INFO.phones.smartphones);
    expect(html).toContain(`href="${STORE_INFO.instagram}"`);
  });

  // Elle doit s'afficher là où le reste casse : aucun script, aucun style récent.
  it("n'a ni script ni style récent", () => {
    expect(html).not.toMatch(/<script|@layer|var\(|oklch|color-mix|\bgap:|clamp\(/);
  });
});
