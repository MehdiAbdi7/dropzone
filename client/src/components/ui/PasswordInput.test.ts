import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import PasswordInput from "./PasswordInput";

describe("PasswordInput", () => {
  it("cache un mot de passe avec un vrai champ mot de passe", () => {
    expect(renderToStaticMarkup(createElement(PasswordInput, { id: "p" }))).toContain('type="password"');
  });

  // Le code des prix d'achat (15/12) : avec un champ « mot de passe », le téléphone remplit l'email enregistré dans la
  // recherche de la page, et la liste des pièces tombe à zéro. Le code est masqué sans être un mot de passe.
  it("masque un code sans que le téléphone le prenne pour un mot de passe", () => {
    const html = renderToStaticMarkup(createElement(PasswordInput, { id: "c", code: true }));
    expect(html).not.toContain('type="password"');
    expect(html).toContain("-webkit-text-security:disc");
    expect(html).toContain('autoComplete="off"');
  });
});
