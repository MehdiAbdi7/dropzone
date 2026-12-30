import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/config/db.js";
import type { CatalogChanges } from "../src/modules/offline/catalogChanges.js";
import { offlineVersions } from "../src/modules/offline/offline.service.js";
import { createCatalog, loginAs, resetDb } from "./helpers.js";

// La règle du téléphone, la vraie : ce test compare toutes les pages avant et après, et aucune page changée ne doit être
// parmi celles qu'il sauterait. L'adresse dans une variable : le front n'a pas les mêmes réglages TypeScript que l'API,
// sa compilation ne doit pas suivre ce fichier.
const RULE: string = new URL("../../client/src/lib/offline/targeted.ts", import.meta.url).href;
const { isUntouched } = (await import(RULE)) as { isUntouched: (url: string, changes: CatalogChanges) => boolean };

beforeEach(resetDb);

type Agent = Awaited<ReturnType<typeof loginAs>>["agent"];

async function setup() {
  await createCatalog();
  // Deux séries, pour que les affiches et les pages de série existent.
  for (const [brand, model, name] of [["iphone", "apple-iphone-15-pro-max", "iPhone 15"], ["samsung", "samsung-galaxy-s24-ultra", "Galaxy S24"]] as const) {
    const { id: brandId } = await prisma.brand.findFirstOrThrow({ where: { slug: brand } });
    const series = await prisma.series.create({ data: { brandId, name, slug: name.toLowerCase().replaceAll(" ", "-") } });
    await prisma.deviceModel.update({ where: { slug: model }, data: { seriesId: series.id } });
  }
  const { agent } = await loginAs("admin");
  // Le journal repart d'une seule ligne : le numéro gardé par le téléphone.
  await prisma.dataChange.deleteMany();
  const charger = await prisma.product.findUniqueOrThrow({ where: { slug: "chargeur-usb-c-20-w" } });
  const mark = await prisma.dataChange.create({ data: { area: "catalog", productId: charger.id } });
  return { agent, since: mark.id };
}

// Les adresses que « Télécharger le back-office » garde dans le catalogue.
async function keptUrls(): Promise<string[]> {
  const [categories, products, series, brands, models] = await Promise.all([
    prisma.category.findMany(),
    prisma.product.findMany({ select: { id: true } }),
    prisma.series.findMany({ include: { brand: { include: { category: true } }, models: true } }),
    prisma.brand.findMany(),
    prisma.deviceModel.findMany(),
  ]);
  return [
    "/categories",
    "/admin/catalog",
    "/admin/products?page=1&sort=recent",
    ...products.map((one) => `/admin/products/${one.id}`),
    ...categories.flatMap((one) => [`/series?category=${one.slug}`, `/admin/catalog/categories/${one.id}`, `/admin/variants?category=${one.slug}&limit=200`]),
    ...brands.map((one) => `/admin/catalog/brands/${one.id}`),
    ...series.flatMap((one) => [`/series/${one.brand.category.slug}/${one.brand.slug}/${one.slug}`, `/admin/catalog/series/${one.id}`]),
    ...models.map((model) => `/admin/models/${model.id}/colors`),
    ...categories.flatMap((category) => models.map((model) => `/admin/variants?${new URLSearchParams({ category: category.slug, limit: "200", q: model.name })}`)),
  ];
}

async function readAll(agent: Agent) {
  const bodies = new Map<string, string>();
  for (const url of await keptUrls()) {
    const response = await agent.get(url);
    bodies.set(url, `${response.status} ${response.text}`);
  }
  return bodies;
}

const variant = (reference: string) => prisma.productVariant.findUniqueOrThrow({ where: { reference } });

const CHANGES: [string, () => Promise<unknown>][] = [
  ["une vente (le stock baisse)", async () => prisma.productVariant.update({ where: { id: (await variant("IP-NEW-256")).id }, data: { stock: 2 } })],
  ["la dernière pièce vendue", async () => prisma.productVariant.update({ where: { id: (await variant("IP-R-DEAL")).id }, data: { stock: 0 } })],
  ["un prix corrigé", async () => prisma.productVariant.update({ where: { id: (await variant("COQ-IP15PM")).id }, data: { price: 1500 } })],
  [
    "une nouvelle variante",
    async () => prisma.productVariant.create({ data: { productId: (await variant("IP-NEW-256")).productId, reference: "IP-NEW-512", price: 285000, stock: 1, options: { Stockage: "512 Go" } } }),
  ],
  ["une photo d'un produit", async () => prisma.productImage.create({ data: { productId: (await variant("IP-NEW-256")).productId, url: "https://exemple.dz/a.jpg", position: 9 } })],
];

describe("« Chercher les nouveautés » ciblé", () => {
  it.each(CHANGES)("%s : aucune page changée n'est sautée", async (_name, change) => {
    const { agent, since } = await setup();
    const before = await readAll(agent);
    await change();
    const { changes } = await offlineVersions(new Date(), since);
    expect(changes).not.toBeNull();
    const after = await readAll(agent);

    const changed = [...after.keys()].filter((url) => after.get(url) !== before.get(url));
    expect(changed.length).toBeGreaterThan(0);
    expect(changed.filter((url) => isUntouched(url, changes!))).toEqual([]);
    // Et le raccourci sert à quelque chose : des pages sont bien sautées.
    expect([...after.keys()].filter((url) => isUntouched(url, changes!)).length).toBeGreaterThan(0);
  });

  // La vraie route de vente : si elle touchait une table « tout revérifier », le raccourci ne servirait jamais.
  it("une vraie vente au comptoir : raccourci pris, aucune page oubliée", async () => {
    const { agent } = await setup();
    await agent.post("/admin/cash/open").send({ openingFloat: 10_000 }).expect(201);
    const { catalog: since } = await offlineVersions();
    const before = await readAll(agent);
    await agent.post("/admin/sales").send({ fullName: "Amine Test", phone: "0555 12 34 56", method: "cash", lines: [{ reference: "IP-NEW-256", quantity: 1 }] }).expect(201);
    const { changes } = await offlineVersions(new Date(), since);
    expect(changes).not.toBeNull();
    const after = await readAll(agent);
    const changed = [...after.keys()].filter((url) => after.get(url) !== before.get(url));
    expect(changed.filter((url) => isUntouched(url, changes!))).toEqual([]);
  });

  it.each<[string, () => Promise<unknown>]>([
    ["un produit renommé", () => prisma.product.update({ where: { slug: "iphone-15-pro-max" }, data: { name: "iPhone 15 PM" } })],
    ["un produit supprimé", () => prisma.product.delete({ where: { slug: "chargeur-usb-c-20-w" } })],
    ["un modèle modifié", () => prisma.deviceModel.update({ where: { slug: "apple-iphone-15-pro-max" }, data: { releaseYear: 2025 } })],
  ])("%s : tout est revérifié", async (_name, change) => {
    const { since } = await setup();
    await change();
    expect((await offlineVersions(new Date(), since)).changes).toBeNull();
  });

  it("un numéro trop ancien (effacé du journal) : tout est revérifié", async () => {
    const { since } = await setup();
    await prisma.dataChange.delete({ where: { id: since } });
    expect((await offlineVersions(new Date(), since)).changes).toBeNull();
  });
});
