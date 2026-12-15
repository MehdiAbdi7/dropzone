import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CostInput } from "./CostGuard";

const role = vi.hoisted(() => ({ canEdit: true }));
vi.mock("../ReadOnly", () => ({ useCanEdit: () => role.canEdit }));

const render = () => renderToStaticMarkup(createElement(CostInput, { value: "3500", onChange: () => {} }));

describe("CostInput", () => {
  it("demande le code avec un bouton à qui modifie la page", () => {
    role.canEdit = true;
    expect(render()).toContain("<button");
  });

  // En consultation (15/12), la fiche est dans un `fieldset disabled` qui désactive tout bouton : le responsable commande
  // ne pouvait pas toucher les points pour taper le code.
  it("demande le code sans bouton à qui consulte, pour rester touchable", () => {
    role.canEdit = false;
    const html = render();
    expect(html).not.toContain("<button");
    expect(html).toContain('role="button"');
    expect(html).not.toContain("3500");
  });
});
