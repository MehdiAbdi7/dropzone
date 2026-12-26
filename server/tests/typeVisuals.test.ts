import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/config/db.js";
import { deleteFromCloudinary } from "../src/config/cloudinary.js";
import { createCatalog, loginAs, resetDb } from "./helpers.js";

// Cloudinary simulé : l'envoi rend une adresse sans quitter le PC.
vi.mock("../src/config/cloudinary.js", () => ({
  uploadToCloudinary: vi.fn(async () => ({ url: "https://x/socle.webp", publicId: "dropzone/stage/socle" })),
  isCloudinaryReady: vi.fn(() => true),
  deleteFromCloudinary: vi.fn(async () => undefined),
}));

// La tuile d'un type d'accessoires (18/12) : la même composition que celle d'une catégorie, sur le socle « type-<id> ».
let admin: Awaited<ReturnType<typeof loginAs>>["agent"];
let catalog: Awaited<ReturnType<typeof createCatalog>>;
let typeId: number;

beforeEach(async () => {
  vi.clearAllMocks();
  await resetDb();
  await prisma.stageSlot.deleteMany();
  catalog = await createCatalog();
  typeId = (await prisma.brand.findFirstOrThrow({ where: { categoryId: catalog.accessories.id } })).id;
  ({ agent: admin } = await loginAs("admin"));
});

const send = (stage: string, slot: string) =>
  admin
    .post(`/admin/stage/${stage}/${slot}/photo`)
    .attach("image", Buffer.from("fake"), { filename: "photo.png", contentType: "image/png" });

const firstType = async () => (await request(app).get("/accessories/accessoires")).body.data.types[0];

describe("La composition d'un type d'accessoires", () => {
  it("donne le numéro du type et aucune photo au départ", async () => {
    expect(await firstType()).toMatchObject({ id: typeId, photos: [] });
  });

  it("range la photo envoyée sur le socle du type, avec la place réglée", async () => {
    expect((await send(`type-${typeId}`, "extra-1")).status).toBe(200);
    const layout = { slots: [{ slot: "extra-1", x: 10, y: 20, w: 40, z: 2 }] };
    expect((await admin.put(`/admin/stage/type-${typeId}/layout`).send(layout)).status).toBe(204);
    expect((await firstType()).photos).toEqual([{ slot: "extra-1", url: "https://x/socle.webp", x: 10, y: 20, w: 40, z: 2 }]);
  });

  it("refuse une marque d'appareils, un type inconnu et un septième emplacement", async () => {
    expect((await send(`type-${catalog.iphoneBrand.id}`, "extra-1")).status).toBe(404);
    expect((await send("type-999999", "extra-1")).status).toBe(404);
    expect((await send(`type-${typeId}`, "extra-7")).status).toBe(400);
  });

  it("range l'affiche du type à part de ses photos, et la donne à la Boutique et à la Vitrine", async () => {
    expect((await firstType()).coverUrl).toBeNull();
    expect((await send(`type-${typeId}`, "cover")).status).toBe(200);
    expect(await firstType()).toMatchObject({ coverUrl: "https://x/socle.webp", photos: [] });
    const page = (await admin.get(`/admin/catalog/categories/${catalog.accessories.id}`)).body.data;
    expect(page.brands.find((type: { id: number }) => type.id === typeId).coverUrl).toBe("https://x/socle.webp");
  });

  it("refuse une affiche à une catégorie : elle garde ses photos sur le socle", async () => {
    expect((await send(`category-${catalog.accessories.id}`, "cover")).status).toBe(400);
  });

  it("efface les photos quand le type est supprimé", async () => {
    const empty = await prisma.brand.create({ data: { categoryId: catalog.accessories.id, name: "Vide", slug: "vide" } });
    await send(`type-${empty.id}`, "extra-1");
    expect((await admin.delete(`/admin/brands/${empty.id}`)).status).toBe(204);
    expect(await prisma.stageSlot.count({ where: { stage: `type-${empty.id}` } })).toBe(0);
    expect(deleteFromCloudinary).toHaveBeenCalledWith("dropzone/stage/socle", "photo");
  });
});
