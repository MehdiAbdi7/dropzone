import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/config/db.js";
import { type CloudFile, reportPage, textsWithPhotos, unusedFiles } from "../src/scripts/lib/unusedPhotos.js";
import { createCatalog, resetDb } from "./helpers.js";

const NOW = Date.parse("2026-12-26T12:00:00Z");
const file = (publicId: string, createdAt = "2026-11-01T10:00:00Z"): CloudFile => ({ publicId, url: `https://res.cloudinary.com/demo/image/upload/v1/${publicId}.webp`, bytes: 1024, createdAt, kind: "photo" });
const urlOf = (publicId: string) => file(publicId).url;

let catalog: Awaited<ReturnType<typeof createCatalog>>;
beforeEach(async () => {
  await resetDb();
  await prisma.stageSlot.deleteMany();
  catalog = await createCatalog();
});

describe("Les fichiers inutiles de Cloudinary", () => {
  it("garde toute photo citée par la base, où qu'elle soit", async () => {
    const { iphone, iphoneBrand, accessories } = catalog;
    await prisma.productImage.create({ data: { productId: catalog.phone.id, url: urlOf("dropzone/products/a"), publicId: "dropzone/products/a" } });
    await prisma.modelColorPhoto.create({ data: { deviceModelId: iphone.id, color: "Noir", url: urlOf("dropzone/colors/a"), publicId: "dropzone/colors/a" } });
    await prisma.stageSlot.create({ data: { stage: "home", slot: "x", url: urlOf("dropzone/stage/a"), publicId: "dropzone/stage/a" } });
    await prisma.series.create({ data: { brandId: iphoneBrand.id, name: "iPhone 15", slug: "iphone-15", coverUrl: urlOf("dropzone/series/a") } });
    const type = await prisma.brand.create({ data: { categoryId: accessories.id, name: "Coques", slug: "coques", logoUrl: urlOf("dropzone/brands/type") } });
    await prisma.accessoryMaker.create({ data: { typeId: type.id, name: "Oraimo", slug: "oraimo", logoUrl: urlOf("dropzone/brands/marque") } });
    // Dans un champ JSON, sans colonne à son nom.
    await prisma.product.update({ where: { id: catalog.phone.id }, data: { specs: { Photo: urlOf("dropzone/products/json") } } });
    // Une suppression en attente ne rend pas le fichier utile.
    await prisma.mediaOrphan.create({ data: { publicId: "dropzone/products/perdue", kind: "photo" } });

    const used = ["products/a", "colors/a", "stage/a", "series/a", "brands/type", "brands/marque", "products/json"].map((id) => file(`dropzone/${id}`));
    const lost = [file("dropzone/products/perdue"), file("dropzone/series/ancienne")];
    expect(unusedFiles([...used, ...lost], await textsWithPhotos(prisma), NOW)).toEqual(lost);
  });

  it("ne touche ni aux autres projets, ni à une photo du jour, ni à un nom avec des accents", () => {
    const texts = "https://res.cloudinary.com/demo/image/upload/v1/dropzone/products/t%C3%A9l%C3%A9phone.webp";
    expect(unusedFiles([file("niwa/plat"), file("dropzone/products/neuve", "2026-12-26T09:00:00Z"), file("dropzone/products/téléphone")], texts, NOW)).toEqual([]);
  });

  it("présente chaque fichier dans une page, par dossier", () => {
    const page = reportPage([file("dropzone/series/a"), file('dropzone/brands/"><script>')]);
    expect(page).toContain("2 fichiers inutiles");
    expect(page).toContain("dropzone/series");
    expect(page).not.toContain("<script>");
  });
});
