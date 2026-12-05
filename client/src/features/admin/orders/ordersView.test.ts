import { describe, expect, it } from "vitest";
import { changeView, FIRST_VIEW, SORT_CHOICES } from "./ordersView";

// Ce qu'une liste de commandes montre (06/12) : l'onglet, la recherche, le sens du tri et la page.
describe("changeView", () => {
  const onPage3 = { ...FIRST_VIEW, page: 3 };

  it("arrive sur les nouvelles commandes, les plus récentes d'abord, page 1", () => {
    expect(FIRST_VIEW).toEqual({ tab: "new", q: "", sort: "newest", page: 1 });
  });

  it("revient à la page 1 quand on change de sens, d'onglet ou de recherche", () => {
    expect(changeView(onPage3, { sort: "oldest" })).toEqual({ ...FIRST_VIEW, sort: "oldest" });
    expect(changeView(onPage3, { tab: "ongoing" }).page).toBe(1);
    expect(changeView(onPage3, { q: "amine" }).page).toBe(1);
  });

  it("garde le sens choisi en changeant d'onglet, de recherche ou de page", () => {
    const oldest = changeView(FIRST_VIEW, { sort: "oldest" });
    expect(changeView(oldest, { tab: "ongoing" }).sort).toBe("oldest");
    expect(changeView(oldest, { q: "amine" }).sort).toBe("oldest");
    expect(changeView(oldest, { page: 2 })).toEqual({ ...oldest, page: 2 });
  });

  it("propose les deux sens, nommés en toutes lettres", () => {
    expect(SORT_CHOICES.map((choice) => [choice.value, `Plus ${choice.label} d'abord`])).toEqual([
      ["newest", "Plus récentes d'abord"],
      ["oldest", "Plus anciennes d'abord"],
    ]);
  });
});
