import { describe, expect, it } from "vitest";
import { areaOf, markOf, parseVersions, readVersions } from "./versions";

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

describe("markOf : une partie a du nouveau quand son numéro change", () => {
  it("les pages suivent le site, le catalogue ses écritures, les commandes et les chiffres aussi le jour", () => {
    expect(markOf("pages", null, "2026-12-30", "abc")).toBe("abc");
    expect(markOf("catalog", v({ catalog: 7 }), "2026-12-30", "abc")).toBe("7");
    expect(markOf("orders", v({ orders: 5 }), "2026-12-30", "abc")).not.toBe(markOf("orders", v({ orders: 5 }), "2026-12-31", "abc"));
    expect(markOf("repairs", v(), "2026-12-30", "abc")).toBe(markOf("repairs", v({ data: 9 }), "2026-12-31", "xyz"));
  });
  it("sans réponse du serveur, on ne sait pas", () => {
    expect(markOf("catalog", null, "2026-12-30", "abc")).toBeNull();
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
