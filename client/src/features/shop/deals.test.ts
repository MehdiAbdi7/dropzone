import { describe, expect, it } from "vitest";
import type { Category, DeviceOffer } from "@/types/api";
import { dealShelf } from "./deals";
import type { FoundDevice } from "./deviceSearch";

const offer = (condition: DeviceOffer["condition"], price: number): DeviceOffer => ({ condition, price, options: {} });
const device = (brand: string, name: string, ...offers: DeviceOffer[]): FoundDevice => ({ name, slug: name, brand, series: null, maker: null, image: null, offers });
const phones = { name: "Smartphones", slug: "smartphones", kind: "phone", productCount: 80, minPrice: 15_000, brands: ["iphone", "samsung", "honor"].map((slug) => ({ name: slug, slug, productCount: 20 })) } as unknown as Category;

describe("un rayon de « Nos occasions »", () => {
  it("compte les seules occasions, avec leur prix de départ", () => {
    const shelf = dealShelf(phones, [
      device("iphone", "iPhone 15", offer("refurbished", 95_000), offer("refurbished", 90_000), offer("new", 15_000)),
      device("samsung", "Galaxy S24", offer("refurbished", 110_000)),
      device("samsung", "Galaxy S26", offer("new", 200_000)),
      device("honor", "Honor 90"),
    ]);
    expect(shelf).toMatchObject({ slug: "smartphones", productCount: 2, minPrice: 90_000 });
    expect(shelf?.brands.map(({ slug, productCount }) => [slug, productCount])).toEqual([["iphone", 1], ["samsung", 1], ["honor", 0]]);
  });

  it("n'existe pas sans occasion", () => {
    expect(dealShelf(phones, [device("samsung", "Galaxy S26", offer("new", 200_000)), device("honor", "Honor 90")])).toBeNull();
    expect(dealShelf(phones, [])).toBeNull();
  });
});
