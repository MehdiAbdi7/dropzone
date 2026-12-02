import { describe, expect, it } from "vitest";
import { isRememberable, safeResumeHref } from "./shopMemory";

describe("isRememberable", () => {
  it("retient la boutique, ses pages et les fiches produit", () => {
    expect(isRememberable("/boutique")).toBe(true);
    expect(isRememberable("/boutique/smartphones/iphone/iphone-17")).toBe(true);
    expect(isRememberable("/produits/iphone-air/couleurs")).toBe(true);
  });

  it("ignore le reste du site", () => {
    expect(isRememberable("/")).toBe(false);
    expect(isRememberable("/panier")).toBe(false);
    expect(isRememberable("/suivi")).toBe(false);
    expect(isRememberable("/boutiquefake")).toBe(false);
  });
});

describe("safeResumeHref", () => {
  it("rend l'adresse mémorisée, choix compris", () => {
    const href = "/produits/iphone-air/couleurs?etat=neuf&couleur=Noir&variante=ABC";
    expect(safeResumeHref(href)).toBe(href);
    expect(safeResumeHref("/boutique/smartphones")).toBe("/boutique/smartphones");
  });

  it("refuse tout ce qui n'est pas une page de la boutique du site", () => {
    expect(safeResumeHref(null)).toBeNull();
    expect(safeResumeHref("")).toBeNull();
    expect(safeResumeHref("//autre-site.com/boutique/x")).toBeNull();
    expect(safeResumeHref("https://autre-site.com/boutique/x")).toBeNull();
    expect(safeResumeHref("javascript:alert(1)")).toBeNull();
    expect(safeResumeHref("/panier")).toBeNull();
    expect(safeResumeHref("/boutique/x y")).toBeNull();
    expect(safeResumeHref("/\autre-site.com")).toBeNull();
  });
});
