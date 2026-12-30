import { prisma, type Tx } from "../../config/db.js";
import { AppError } from "../../utils/AppError.js";
import { escapeLike } from "../../utils/escapeLike.js";
import { screenSize } from "../../utils/screenSize.js";
import { destroyPhotos } from "../products/soldMedia.service.js";
import { sameColor } from "./modelColors.js";
import type { ModelBody, ModelListQuery, ModelPatch } from "./model.schema.js";
import { modelSlug } from "./modelSlug.js";

export async function listModels(query: ModelListQuery) {
  const contains = query.q ? escapeLike(query.q) : undefined;
  const models = await prisma.deviceModel.findMany({
    where: {
      kind: query.kind,
      OR: contains
        ? [
            { name: { contains, mode: "insensitive" } },
            { brand: { contains, mode: "insensitive" } },
          ]
        : undefined,
    },
    orderBy: [{ kind: "asc" }, { brand: "asc" }, { name: "asc" }],
    select: {
      id: true,
      brand: true,
      name: true,
      slug: true,
      kind: true,
      releaseYear: true,
      colors: true,
      // Le formulaire d'un accessoire coche une série entière d'un coup (05/12).
      series: { select: { id: true, name: true, brandId: true, brand: { select: { categoryId: true } } } },
      // La photo du modèle est la photo principale de sa fiche, comme dans la Boutique (27/12).
      products: { orderBy: { id: "asc" }, select: { id: true, specs: true, images: { orderBy: { position: "asc" }, take: 1, select: { url: true } } } },
      _count: { select: { products: true, compatibleProducts: true } },
    },
  });
  return models.map(({ _count, series, products, ...model }) => ({
    ...model,
    image: products.find((product) => product.images.length > 0)?.images[0]?.url ?? null,
    // Son écran, écrit sur sa fiche : le back-office montre chaque appareil à sa vraie taille (30/12).
    screen: products.map(({ specs }) => (specs as Record<string, string> | null)?.["Écran"]).find(Boolean) ?? null,
    // Un modèle n'a qu'une fiche : « Nouveau produit » ajoute dedans au lieu d'en créer une refusée.
    productId: products[0]?.id ?? null,
    series: series?.name ?? null,
    // Où il est rangé, et s'il a sa fiche (26/12) : la page Produits liste ceux qui ne l'ont pas encore.
    seriesId: series?.id ?? null,
    brandId: series?.brandId ?? null,
    categoryId: series?.brand.categoryId ?? null,
    products: _count.products,
    usage: _count.products + _count.compatibleProducts,
  }));
}

// La marque relie un modèle aux autres et à la marque de la boutique par son texte exact : « apple » reprend « Apple ».
async function knownSpelling(brand: string) {
  const same = { equals: escapeLike(brand), mode: "insensitive" as const };
  const shop = await prisma.brand.findFirst({ where: { makerName: same }, select: { makerName: true } });
  if (shop?.makerName) return shop.makerName;
  const model = await prisma.deviceModel.findFirst({ where: { brand: same }, select: { brand: true } });
  return model?.brand ?? brand;
}

// Le couple (marque, nom) est unique : un doublon donne P2002 → 409.
export async function createModel({ name, kind, releaseYear, ...body }: ModelBody) {
  const brand = await knownSpelling(body.brand);
  return prisma.deviceModel.create({
    data: { brand, name, kind, releaseYear, slug: modelSlug(brand, name) },
  });
}

// Une année fausse rangerait mal le modèle. Les couleurs officielles sont des noms de la
// liste « Couleurs » (leur teinte donne les pastilles), dans l'ordre donné, sans doublon.
// La lueur est une de ces couleurs : en retirer la couleur fait revenir la lueur par défaut.
export async function updateModel(id: number, body: ModelPatch) {
  const current = await prisma.deviceModel.findUnique({
    where: { id },
    select: { colors: true, posterColor: true, colorPhotos: { select: { id: true, color: true, publicId: true } } },
  });
  if (!current) {
    throw new AppError(404, "Modèle introuvable");
  }

  const colors = body.colors ? [...new Set(body.colors)] : undefined;
  if (colors && colors.length > 0) {
    const known = await prisma.choice.count({ where: { group: "color", label: { in: colors } } });
    if (known !== colors.length) {
      throw new AppError(400, "Choisissez des couleurs de la liste « Couleurs »");
    }
  }
  // Étape Couleur (relecture du 05/11) : les couleurs du modèle rangent ses exemplaires dans
  // la boutique. Retirer une couleur encore portée cacherait ces exemplaires : refusé.
  if (colors) {
    const removed = current.colors.filter((color) => !colors.some((kept) => sameColor(kept, color)));
    if (removed.length > 0) {
      const variants = await prisma.productVariant.findMany({
        where: { product: { deviceModelId: id } },
        select: { options: true },
      });
      for (const color of removed) {
        const count = variants.filter((v) => sameColor((v.options as Record<string, string>).Couleur ?? "", color)).length;
        if (count > 0) {
          throw new AppError(
            409,
            `La couleur « ${color} » est encore portée par ${count} exemplaire${count > 1 ? "s" : ""} : changez-les d'abord dans la fiche produit`,
          );
        }
      }
    }
  }
  const officialColors = colors ?? current.colors;
  if (body.posterColor && !officialColors.includes(body.posterColor)) {
    throw new AppError(400, "Choisissez la lueur parmi les couleurs du modèle");
  }
  // Sans nouvelle lueur, l'ancienne est gardée si elle reste une couleur du modèle.
  const posterColor =
    body.posterColor !== undefined
      ? body.posterColor
      : current.posterColor && !officialColors.includes(current.posterColor)
        ? null
        : undefined;

  // Une couleur retirée emporte sa photo : plus aucune page ne la montre.
  const orphans = colors ? current.colorPhotos.filter((photo) => !colors.some((kept) => sameColor(kept, photo.color))) : [];
  const [model] = await prisma.$transaction([
    prisma.deviceModel.update({
      where: { id },
      data: { releaseYear: body.releaseYear, colors, posterColor },
    }),
    prisma.modelColorPhoto.deleteMany({ where: { id: { in: orphans.map((photo) => photo.id) } } }),
  ]);
  await destroyPhotos(orphans.map((photo) => photo.publicId));
  return model;
}

// ON DELETE RESTRICT depuis products : un modèle encore vendu est refusé (P2003 → 409).
export async function deleteModel(id: number) {
  const { colorPhotos } = await prisma.deviceModel.delete({ where: { id }, select: { colorPhotos: { select: { publicId: true } } } });
  await destroyPhotos(colorPhotos.map((photo) => photo.publicId));
}

// Les téléphones groupés par taille d'écran (back-office, 12/11) : le bouton « Ajouter les
// téléphones de 6,7 pouces » d'une variante de verre. La taille vient de la caractéristique
// « Écran » de la fiche du modèle ; un téléphone sans fiche ou sans taille lisible n'y est pas.
// `db` : une transaction, pour le script qui crée les verres (accessories:refonte).
export async function listScreenSizes(db: Tx = prisma) {
  // Par modèle (une seule entrée chacun), avec la première fiche qui dit sa taille.
  const models = await db.deviceModel.findMany({
    where: { kind: "phone", products: { some: {} } },
    select: { id: true, brand: true, name: true, products: { orderBy: { id: "asc" }, select: { specs: true } } },
    orderBy: [{ brand: "asc" }, { name: "asc" }],
  });
  const bySize = new Map<string, { id: number; brand: string; name: string }[]>();
  for (const { products, ...model } of models) {
    const size = products
      .map((product) => screenSize((product.specs as Record<string, string> | null)?.["Écran"]))
      .find((found) => found !== null);
    if (size) {
      bySize.set(size, [...(bySize.get(size) ?? []), model]);
    }
  }
  return [...bySize]
    .sort(([a], [b]) => Number(a.split(" ")[0].replace(",", ".")) - Number(b.split(" ")[0].replace(",", ".")))
    .map(([size, models]) => ({ size, models }));
}
