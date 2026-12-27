import { describe, expect, it } from "vitest";
import type { FoundDevice } from "./deviceSearch";
import { relatedDevices } from "./related";

const device = (slug: string, price: number | null, usage?: string, series: string | null = slug): FoundDevice => ({
  name: slug,
  slug,
  image: null,
  maker: null,
  brand: "asus",
  series,
  allColors: true,
  offers: price === null ? [] : [{ condition: "refurbished", price, options: {}, usage }],
});

const slugs = (result: ReturnType<typeof relatedDevices>) => result.devices.map((one) => one.slug);

describe("les appareils proposés sous une fiche", () => {
  const seen = device("vu", 200_000, "Gaming : haut de gamme", "rog");

  it("met la série d'abord, puis le même usage et la même gamme, puis le prix le plus proche", () => {
    const list = [
      seen,
      device("bureautique", 200_000, "Études et bureautique : milieu de gamme"),
      device("gaming-milieu", 190_000, "Gaming : milieu de gamme"),
      device("gaming-haut", 260_000, "Gaming : haut de gamme"),
      device("serie", 90_000, undefined, "rog"),
      device("epuise", null, undefined, "rog"),
    ];
    const result = relatedDevices(list, "vu");
    expect(slugs(result)).toEqual(["serie", "gaming-haut", "gaming-milieu", "bureautique"]);
    expect(result.sameSeries).toBe(false);
  });

  it("dit quand tout vient de la série, et ne propose rien sans autre appareil en stock", () => {
    const list = [seen, ...["a", "b", "c", "d", "e"].map((slug) => device(slug, 100_000, undefined, "rog"))];
    expect(relatedDevices(list, "vu").sameSeries).toBe(true);
    expect(slugs(relatedDevices(list, "vu"))).toHaveLength(5);
    expect(relatedDevices([seen], "vu")).toEqual({ devices: [], sameSeries: false });
  });
});
