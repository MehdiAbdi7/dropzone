import { describe, expect, it } from "vitest";
import { publishedReviews } from "./reviews";

describe("les avis de l'accueil", () => {
  it("ne montre que les avis dont le texte a été collé", () => {
    const written = { author: "Amine", date: "décembre 2026", text: "Très bien." };
    expect(publishedReviews([written, { author: "Sara", date: "novembre 2026", text: "  " }])).toEqual([written]);
  });
});
