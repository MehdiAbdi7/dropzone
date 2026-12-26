import { beforeEach, describe, expect, it, vi } from "vitest";
import { deleteFromCloudinary } from "../src/config/cloudinary.js";
import { uploadedPhotoId } from "../src/config/cloudinaryUrl.js";
import { prisma } from "../src/config/db.js";
import { createCatalog, loginAs, resetDb } from "./helpers.js";

const photoUrl = (id: string) => `https://res.cloudinary.com/demo/image/upload/v1796479213/${id}.webp`;

// Cloudinary simulé : l'envoi rend l'adresse d'une photo « nouvelle », rangée dans le dossier demandé.
vi.mock("../src/config/cloudinary.js", () => ({
  uploadToCloudinary: vi.fn(async (_buffer: Buffer, folder: string) => ({ url: `https://res.cloudinary.com/demo/image/upload/v1/${folder}/nouvelle.webp`, publicId: `${folder}/nouvelle` })),
  isCloudinaryReady: vi.fn(() => true),
  deleteFromCloudinary: vi.fn(async () => undefined),
}));

// Une photo remplacée ou supprimée part aussi de Cloudinary (26/12, demande de Mehdi : sinon le compte se remplit pour rien).
// Les logos, les affiches de séries et les couleurs d'un modèle supprimé y restaient.
let admin: Awaited<ReturnType<typeof loginAs>>["agent"];
let catalog: Awaited<ReturnType<typeof createCatalog>>;

beforeEach(async () => {
  vi.clearAllMocks();
  vi.mocked(deleteFromCloudinary).mockReset().mockResolvedValue(undefined);
  await resetDb();
  await prisma.stageSlot.deleteMany();
  catalog = await createCatalog();
  ({ agent: admin } = await loginAs("admin"));
});

const send = (path: string) => admin.post(path).attach("image", Buffer.from("fake"), { filename: "photo.png", contentType: "image/png" });
const destroyed = () => vi.mocked(deleteFromCloudinary).mock.calls.map(([publicId]) => publicId).sort();
const newType = (logoUrl: string | null = null) => prisma.brand.create({ data: { categoryId: catalog.accessories.id, name: "Coques", slug: "coques", logoUrl } });

describe("Le nom d'un fichier, lu dans son adresse", () => {
  it("ne reconnaît que les photos envoyées par le site", () => {
    expect(uploadedPhotoId(photoUrl("dropzone/brands/oraimo"))).toBe("dropzone/brands/oraimo");
    expect(uploadedPhotoId("https://res.cloudinary.com/demo/image/upload/dropzone/series/s24.webp")).toBe("dropzone/series/s24");
    for (const other of ["/brands/apple.svg", "https://ailleurs.com/dropzone/brands/a.webp", photoUrl("autre-projet/a"), null]) {
      expect(uploadedPhotoId(other), String(other)).toBeNull();
    }
  });
});

describe("Un logo remplacé ou supprimé", () => {
  it("part quand on en envoie un autre, qu'on en choisit un de la bibliothèque ou qu'on supprime la marque", async () => {
    const type = await newType(photoUrl("dropzone/brands/un"));
    expect((await send(`/admin/brands/${type.id}/logo`)).status).toBe(200);
    expect(destroyed()).toEqual(["dropzone/brands/un"]);
    expect((await admin.patch(`/admin/brands/${type.id}`).send({ logoUrl: "/brands/apple.svg" })).status).toBe(200);
    expect(destroyed()).toEqual(["dropzone/brands/nouvelle", "dropzone/brands/un"]);
    await prisma.brand.update({ where: { id: type.id }, data: { logoUrl: photoUrl("dropzone/brands/deux") } });
    expect((await admin.delete(`/admin/brands/${type.id}`)).status).toBe(204);
    expect(destroyed()).toEqual(["dropzone/brands/deux", "dropzone/brands/nouvelle", "dropzone/brands/un"]);
  });

  it("reste quand on change seulement le nom, ou quand il vient de la bibliothèque", async () => {
    const type = await newType(photoUrl("dropzone/brands/un"));
    expect((await admin.patch(`/admin/brands/${type.id}`).send({ name: "Étuis" })).status).toBe(200);
    expect((await send(`/admin/brands/${catalog.iphoneBrand.id}/logo`)).status).toBe(200);
    expect(destroyed()).toEqual([]);
  });

  it("reste tant qu'une autre marque s'en sert", async () => {
    const type = await newType();
    const logoUrl = photoUrl("dropzone/brands/partage");
    const [one, two] = await Promise.all(["Oraimo", "Baseus"].map((name) => prisma.accessoryMaker.create({ data: { typeId: type.id, name, slug: name.toLowerCase(), logoUrl } })));
    expect((await send(`/admin/accessory-makers/${one.id}/logo`)).status).toBe(200);
    expect(destroyed()).toEqual([]);
    expect((await admin.delete(`/admin/accessory-makers/${two.id}`)).status).toBe(204);
    expect(destroyed()).toEqual(["dropzone/brands/partage"]);
  });

  it("part avec le type ou le rayon qui emporte ses marques", async () => {
    const maker = (typeId: number, id: string) => prisma.accessoryMaker.create({ data: { typeId, name: id, slug: id, logoUrl: photoUrl(`dropzone/brands/${id}`) } });
    const type = await newType(photoUrl("dropzone/brands/type"));
    await maker(type.id, "marque");
    expect((await admin.delete(`/admin/brands/${type.id}`)).status).toBe(204);
    expect(destroyed()).toEqual(["dropzone/brands/marque", "dropzone/brands/type"]);

    const shelf = await prisma.category.create({ data: { name: "Audio", slug: "audio", kind: "accessory" } });
    const inside = await prisma.brand.create({ data: { categoryId: shelf.id, name: "Casques", slug: "casques", logoUrl: photoUrl("dropzone/brands/casques") } });
    await maker(inside.id, "sony");
    expect((await admin.delete(`/admin/categories/${shelf.id}`)).status).toBe(204);
    expect(destroyed()).toEqual(["dropzone/brands/casques", "dropzone/brands/marque", "dropzone/brands/sony", "dropzone/brands/type"]);
  });
});

describe("L'affiche d'une série", () => {
  it("part quand on la remplace et quand on supprime la série", async () => {
    const series = await prisma.series.create({ data: { brandId: catalog.iphoneBrand.id, name: "iPhone 15", slug: "iphone-15", coverUrl: photoUrl("dropzone/series/ancienne") } });
    expect((await send(`/admin/series/${series.id}/cover`)).status).toBe(200);
    expect(destroyed()).toEqual(["dropzone/series/ancienne"]);
    expect((await admin.delete(`/admin/series/${series.id}`)).status).toBe(204);
    expect(destroyed()).toEqual(["dropzone/series/ancienne", "dropzone/series/nouvelle"]);
  });
});

describe("Les photos de couleur d'un modèle", () => {
  const newModel = async () => {
    const colors = ["Noir", "Bleu"];
    await prisma.choice.createMany({ data: colors.map((label) => ({ group: "color" as const, label })), skipDuplicates: true });
    const model = await prisma.deviceModel.create({
      data: {
        brand: "Apple", name: "iPhone 27", slug: "iphone-27", kind: "phone", releaseYear: 2037, colors,
        colorPhotos: { create: colors.map((color, at) => ({ color, url: photoUrl(`dropzone/colors/${at}`), publicId: `dropzone/colors/${at}` })) },
      },
    });
    return { id: model.id, colors };
  };

  it("partent avec la couleur retirée, puis avec le modèle", async () => {
    const { id, colors } = await newModel();
    expect((await admin.patch(`/admin/models/${id}`).send({ colors: [colors[1]] })).status).toBe(200);
    expect(destroyed()).toEqual(["dropzone/colors/0"]);
    expect(await prisma.modelColorPhoto.count({ where: { deviceModelId: id } })).toBe(1);
    expect((await admin.delete(`/admin/models/${id}`)).status).toBe(204);
    expect(destroyed()).toEqual(["dropzone/colors/0", "dropzone/colors/1"]);
  });

  it("Cloudinary en panne : la nouvelle photo est gardée, et l'ancienne sera réessayée", async () => {
    const { id, colors } = await newModel();
    vi.mocked(deleteFromCloudinary).mockRejectedValue(new Error("Cloudinary indisponible"));
    expect((await send(`/admin/models/${id}/colors/${encodeURIComponent(colors[0])}/photo`)).status).toBe(200);
    expect(await prisma.mediaOrphan.findMany({ select: { publicId: true } })).toEqual([{ publicId: "dropzone/colors/0" }]);
  });
});
