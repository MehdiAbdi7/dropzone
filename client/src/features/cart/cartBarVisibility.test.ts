import { describe, expect, it } from "vitest";
import { END_ZONE, SCROLL_STEP, TOP_ZONE, atPageEnd, cartBarShown, nextScroll } from "./cartBarVisibility";

const start = { anchor: 0, hiddenByScroll: false };

describe("nextScroll", () => {
  it("se cache quand on descend, revient quand on remonte", () => {
    const down = nextScroll(start, 300);
    expect(down.hiddenByScroll).toBe(true);
    expect(nextScroll(down, 200).hiddenByScroll).toBe(false);
  });

  it("est toujours montrée près du haut de la page", () => {
    const hidden = { anchor: 500, hiddenByScroll: true };
    expect(nextScroll(hidden, TOP_ZONE).hiddenByScroll).toBe(false);
    expect(nextScroll(hidden, 0).hiddenByScroll).toBe(false);
  });

  it("ignore un tremblement plus petit qu'un pas", () => {
    const hidden = { anchor: 400, hiddenByScroll: true };
    expect(nextScroll(hidden, 400 - (SCROLL_STEP - 1))).toBe(hidden);
    const shown = { anchor: 400, hiddenByScroll: false };
    expect(nextScroll(shown, 400 + (SCROLL_STEP - 1))).toBe(shown);
  });

  it("additionne de petits mouvements dans le même sens", () => {
    let memory = { anchor: 400, hiddenByScroll: false };
    for (let y = 401; y <= 409; y++) memory = nextScroll(memory, y);
    expect(memory.hiddenByScroll).toBe(true);
  });
});

describe("atPageEnd", () => {
  it("est vrai tout en bas, faux au milieu", () => {
    expect(atPageEnd(1000, 800, 1800)).toBe(true);
    expect(atPageEnd(1000 - END_ZONE, 800, 1800)).toBe(true);
    expect(atPageEnd(500, 800, 1800)).toBe(false);
  });

  it("est vrai quand la page tient dans l'écran (rien à faire défiler)", () => {
    expect(atPageEnd(0, 800, 800)).toBe(true);
    expect(atPageEnd(0, 800, 600)).toBe(true);
  });
});

describe("cartBarShown", () => {
  it("se montre au repos, se cache en descendant ou en bas de page", () => {
    expect(cartBarShown({ hiddenByScroll: false, atEnd: false, forced: false })).toBe(true);
    expect(cartBarShown({ hiddenByScroll: true, atEnd: false, forced: false })).toBe(false);
    expect(cartBarShown({ hiddenByScroll: false, atEnd: true, forced: false })).toBe(false);
  });

  it("est forcée à l'ajout d'un article, même en bas de page", () => {
    expect(cartBarShown({ hiddenByScroll: true, atEnd: true, forced: true })).toBe(true);
  });
});
