import { describe, expect, it } from "vitest";
import { areaOf, parseVersions, readVersions, staleAreas } from "./versions";

const v = (over: Partial<Record<"catalog" | "orders" | "repairs" | "data", number>> = {}) => ({ catalog: 1, orders: 1, repairs: 1, data: 1, ...over });

describe("areaOf", () => {
  it("range chaque lecture dans sa zone", () => {
    expect(areaOf("/admin/products?page=2&sort=recent")).toBe("catalog");
    expect(areaOf("/admin/products/12")).toBe("catalog");
    expect(areaOf("/admin/catalog/categories/3")).toBe("catalog");
    expect(areaOf("/admin/models/screen-sizes")).toBe("catalog");
    expect(areaOf("/admin/brands")).toBe("catalog");
    expect(areaOf("/admin/parts")).toBe("repairs");
    expect(areaOf("/admin/stats/overview?days=7")).toBe("data");
    expect(areaOf("/admin/customers?page=1")).toBe("data");
    expect(areaOf("/store/hours")).toBe("data");
  });
});

describe("staleAreas", () => {
  it("rien à refaire quand les numéros sont les mêmes", () => {
    expect([...staleAreas(v(), v())]).toEqual([]);
  });
  it("ne refait que les zones qui ont bougé", () => {
    expect([...staleAreas(v(), v({ orders: 5, data: 9 }))].sort()).toEqual(["data", "orders"]);
  });
  it("refait tout sans numéros gardés ou sans réponse du serveur", () => {
    expect(staleAreas(null, v()).size).toBe(4);
    expect(staleAreas(v(), null).size).toBe(4);
  });
});

describe("parseVersions et readVersions", () => {
  it("refuse une forme incomplète", () => {
    expect(parseVersions({ catalog: 1 })).toBeNull();
    expect(parseVersions(null)).toBeNull();
    expect(parseVersions(v())).toEqual(v());
  });
  it("rend null quand le serveur ne connaît pas la route ou plante", async () => {
    expect(await readVersions((async () => new Response("", { status: 404 })) as typeof fetch)).toBeNull();
    expect(await readVersions((async () => Promise.reject(new Error("réseau"))) as typeof fetch)).toBeNull();
    expect(await readVersions((async () => new Response(JSON.stringify({ data: v() }))) as typeof fetch)).toEqual(v());
  });
});
