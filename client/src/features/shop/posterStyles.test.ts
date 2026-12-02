import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Les règles de l'affiche que les tests de fonctions ne voient pas, lues dans styles/series-posters.css.
const css = readFileSync(fileURLToPath(new URL("../../styles/series-posters.css", import.meta.url)), "utf-8");

describe("La piste d'une affiche sur téléphone", () => {
  // Depuis le 02/12 (demande de Mehdi), aucun morceau du modèle voisin ne dépasse : une flèche timide le signale. Le modèle
  // laisse M px au total (M/2 de chaque côté, la marge --side) ; le voisin commence à 100cqw - M/2 + écart : hors du cadre
  // dès que l'écart vaut au moins M/2.
  it("cache entièrement le modèle voisin", () => {
    const rule = css.match(/\.poster-track \{\s*--slide:\s*calc\(100cqw - (\d+)px\);\s*--gap:\s*(\d+)px;/);
    expect(rule, "règle .poster-track introuvable").not.toBeNull();
    const margins = Number(rule![1]);
    const gap = Number(rule![2]);
    expect(gap).toBeGreaterThanOrEqual(margins / 2);
  });

  it("n'a plus de poussée à l'arrivée (elle montrait un bout du voisin)", () => {
    expect(css).not.toMatch(/\.poster-nudge/);
  });

  it("garde une flèche sur chaque bord : un petit bouton rond bien visible, avec une zone du doigt de 44 px au moins", () => {
    const hint = css.match(/\.poster-hint \{([^}]*)\}/);
    expect(hint, "règle .poster-hint introuvable").not.toBeNull();
    const size = Number(hint![1].match(/width:\s*(\d+)px/)?.[1]);
    expect(size).toBeGreaterThanOrEqual(28);
    // Rond, avec un fond et un liseré : le premier essai (un chevron presque transparent) ne se voyait pas.
    expect(hint![1]).toMatch(/border-radius:\s*999px/);
    expect(hint![1]).toMatch(/background:/);
    expect(hint![1]).toMatch(/border:\s*1px solid/);
    expect(hint![1]).not.toMatch(/opacity:/);
    // La zone du doigt dépasse le bouton : 32 px + 2 × 8 px.
    const reach = Number(css.match(/\.poster-hint::after \{[^}]*inset:\s*-(\d+)px/)?.[1]);
    expect(size + 2 * reach).toBeGreaterThanOrEqual(44);
    expect(css).toMatch(/\.poster-hint-left \{/);
    expect(css).toMatch(/\.poster-hint-right \{/);
  });
});

describe("La piste d'une série d'un seul modèle", () => {
  // La marge gauche de `.poster-track` (--side) sert à centrer le premier modèle d'une piste qui
  // en a plusieurs, entre deux voisins. Avec un seul modèle (Huawei P30), il n'y a ni voisin ni
  // marge de droite pour la compenser : la carte restait poussée à droite (remarque de Mehdi, 25/11).
  it("n'a aucune marge de côté, pour que la carte soit au milieu", () => {
    const rule = css.match(/\.poster-track-single \{([^}]*)\}/);
    expect(rule, "règle .poster-track-single introuvable").not.toBeNull();
    expect(rule![1]).toMatch(/padding-left:\s*0\b/);
  });
});
