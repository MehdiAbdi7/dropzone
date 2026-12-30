import { originGroups } from "./variantOrigins.js";
import { prisma, type Tx } from "../../config/db.js";
import type { Condition, Prisma, ProductKind } from "../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import { escapeLike } from "../../utils/escapeLike.js";
import { paginate, paginationMeta } from "../../utils/pagination.js";
import type { ProductListQuery } from "./product.schema.js";
import { posterOf } from "./variantMedia.rules.js";

// Une variante qu'on peut vendre et montrer (23/11) : publiée. Une variante en brouillon n'est vendue nulle part
// (boutique, comptoir, téléphone, échange) et n'entre dans aucun prix ni stock affiché.
export const SELLABLE = { status: "published" } as const satisfies Prisma.ProductVariantWhereInput;

// Les catégories dont les produits ont un modèle d'appareil et peuvent être reconditionnés.
export const DEVICE_KINDS: ProductKind[] = ["phone", "tablet", "laptop", "watch"];

// Le prix « à partir de » : la variante la moins chère encore en stock.
// Si tout est vendu, la moins chère tout court (la carte affiche alors « Rupture »).
export function computeMinPrice(variants: { price: number; stock: number }[]): number {
  if (variants.length === 0) {
    return 0;
  }
  const inStock = variants.filter((variant) => variant.stock > 0);
  const pool = inStock.length > 0 ? inStock : variants;
  return Math.min(...pool.map((variant) => variant.price));
}

export function computeMinNewPrice(
  variants: { condition?: Condition; price: number; stock: number }[],
): number | null {
  const newVariants = variants.filter((variant) => (variant.condition ?? "new") === "new");
  return newVariants.length > 0 ? computeMinPrice(newVariants) : null;
}

// Recalcule les prix affichés après une commande, une annulation ou une modification.
// Reçoit le client de la transaction : les prix changent en même temps que le stock.
export async function refreshMinPrice(tx: Tx, productIds: (number | null)[]): Promise<void> {
  // Toujours dans le même ordre (par identifiant) : deux transactions qui touchent les mêmes
  // produits ne se verrouillent pas en sens inverse (interblocage, donc erreur 500).
  const ids = [...new Set(productIds.filter((id): id is number => id !== null))].sort((a, b) => a - b);
  for (const id of ids) {
    const variants = await tx.productVariant.findMany({
      where: { productId: id, ...SELLABLE },
      select: { condition: true, price: true, stock: true },
    });
    await tx.product.update({
      where: { id },
      data: { minPrice: computeMinPrice(variants), newPrice: computeMinNewPrice(variants) },
    });
  }
}

type ConditionFields = {
  condition: Condition;
  grade: number | null;
  batteryHealth: number | null;
  batteryHealthMax?: number | null;
  replacedParts: string[];
  compatibleParts: string[];
  defects: string[];
  limitations: string[];
  withBox: boolean | null;
  details: string | null;
  origin: string | null;
  reference: string | null;
};

const BOX_LABELS = { true: "Avec sa boîte d'origine", false: "Sans boîte", null: "Boîte non précisée" } as const;

// La fiche d'une affaire en une ligne, recopiée dans la commande pour que le client et
// le magasin sachent ce qui a été vendu : « Note 9/10 · Batterie 87 % · Remplacé :
// Batterie (d'origine), Écran (compatible) · Défauts : aucun · Limitations : aucune ·
// Sans boîte », puis l'origine, la référence et les détails s'il y en a. Ce qu'une
// annonce importée ne dit pas est écrit tel quel (« Note non précisée »), jamais
// inventé. Un neuf scellé n'a rien.
export function buildConditionReport(variant: ConditionFields): string | null {
  if (variant.condition === "new") {
    return null;
  }
  const list = (items: string[], empty: string) => (items.length > 0 ? items.join(", ") : empty);
  const replaced = variant.replacedParts.map(
    (part) => `${part} (${variant.compatibleParts.includes(part) ? "compatible" : "d'origine"})`,
  );
  return [
    variant.grade === null ? "Note non précisée" : `Note ${variant.grade}/10`,
    variant.batteryHealth === null ? "Batterie non mesurée" : `Batterie ${variant.batteryHealth}${variant.batteryHealthMax ? ` à ${variant.batteryHealthMax}` : ""} %`,
    `Remplacé : ${list(replaced, "rien")}`,
    `Défauts : ${list(variant.defects, "aucun")}`,
    `Limitations : ${list(variant.limitations, "aucune")}`,
    BOX_LABELS[`${variant.withBox}`],
    ...(variant.origin ? [`Origine : ${variant.origin}`] : []),
    ...(variant.reference ? [`Réf. ${variant.reference}`] : []),
    ...(variant.details ? [`Détails : ${variant.details}`] : []),
  ].join(" · ");
}

// `sortie` se trie en JavaScript ; `arrivages` renvoie les variantes (articles), pas les fiches modèles.
const SORTS: Record<
  Exclude<ProductListQuery["sort"], "sortie" | "arrivages">,
  Prisma.ProductOrderByWithRelationInput[]
> = {
  nouveautes: [{ createdAt: "desc" }, { id: "desc" }],
  "prix-croissant": [{ minPrice: "asc" }, { id: "asc" }],
  "prix-decroissant": [{ minPrice: "desc" }, { id: "desc" }],
};

// Le prix le plus bas parmi les variantes en stock d'un état, ou null s'il n'y en a pas.
export function lowestInStock(variants: { price: number; stock: number }[]): number | null {
  const inStock = variants.filter((variant) => variant.stock > 0);
  return inStock.length > 0 ? Math.min(...inStock.map((variant) => variant.price)) : null;
}

const RELEASE_SORT_MAX = 500;

type ReleaseSortable = { id: number; deviceModel: { releaseYear: number | null } | null; variants: { price: number }[] };

// Du modèle le plus récent au plus ancien (sans année à la fin), puis, la même année, le
// plus cher d'abord. « Le plus cher » = la variante la plus chère, même épuisée : le prix
// « dès » ferait passer un Pro Max qui a un reconditionné bon marché derrière un modèle
// d'entrée de gamme. Prisma ne trie pas sur le maximum d'une relation, d'où ce tri ici.
function byRelease(a: ReleaseSortable, b: ReleaseSortable): number {
  const yearA = a.deviceModel?.releaseYear ?? -Infinity;
  const yearB = b.deviceModel?.releaseYear ?? -Infinity;
  const highest = (product: ReleaseSortable) => Math.max(0, ...product.variants.map((variant) => variant.price));
  return yearB - yearA || highest(b) - highest(a) || b.id - a.id;
}

function getOptionString(options: Prisma.JsonValue, key: string): string | null {
  if (typeof options !== "object" || options === null || Array.isArray(options)) {
    return null;
  }
  const value = options[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

// La photo du modèle dans la couleur d'une variante, si elle existe.
export function colorPhotoOf(photos: { color: string; url: string }[], options: Prisma.JsonValue): string | null {
  const color = getOptionString(options, "Couleur")?.toLowerCase();
  return (color && photos.find((photo) => photo.color.trim().toLowerCase() === color)?.url) || null;
}

async function listArrivalVariants(productWhere: Prisma.ProductWhereInput, query: ProductListQuery) {
  const variantConditions: Prisma.ProductVariantWhereInput[] = [];
  if (query.enstock || query.condition || query.fiche === "complete") {
    variantConditions.push({ stock: { gt: 0 } });
  }
  if (query.condition) {
    variantConditions.push({ condition: query.condition === "neuf" ? "new" : "refurbished" });
  }
  if (query.fiche === "complete") {
    variantConditions.push({
      condition: "refurbished",
      grade: { not: null },
      batteryHealth: { not: null },
    });
  }
  const where: Prisma.ProductVariantWhereInput = {
    product: { is: productWhere },
    ...SELLABLE,
    AND: variantConditions,
  };
  const select = {
    id: true,
    reference: true,
    options: true,
    price: true,
    stock: true,
    condition: true,
    batteryHealth: true,
    batteryHealthMax: true,
    featured: true,
    product: {
      select: {
        id: true,
        name: true,
        slug: true,
        category: { select: { name: true, slug: true } },
        deviceModel: {
          select: {
            brand: true,
            colorPhotos: { select: { color: true, url: true } },
          },
        },
        brand: { select: { name: true } },
        images: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
      },
    },
  } satisfies Prisma.ProductVariantSelect;

  const [total, variants] = await prisma.$transaction([
    prisma.productVariant.count({ where }),
    prisma.productVariant.findMany({
      where,
      // Les « Bonnes affaires » d'abord, dans chaque catégorie (27/12). Les couleurs d'un lot arrivent à la même date : la plus en stock
      // passe devant, puis la dernière remplie (30/12). L'accueil garde la première de chaque modèle.
      orderBy: [{ featured: "desc" }, { stockedAt: "desc" }, { stock: "desc" }, { id: "desc" }],
      ...paginate(query.page, query.limit),
      select,
    }),
  ]);
  const data = variants.map(({ id, reference, options, price, stock, condition, batteryHealth, batteryHealthMax, featured, product }) => {
    const arrivalColor = getOptionString(options, "Couleur");
    const colorPhoto = colorPhotoOf(product.deviceModel?.colorPhotos ?? [], options);
    return {
      id: product.id,
      arrivalVariantId: id,
      // La référence de l'exemplaire (30/11) : le carrousel d'occasions de l'accueil retrouve ainsi l'appareil exact dans la fiche du produit.
      arrivalReference: reference,
      arrivalColor,
      // Le bas de la carte (03/12) : stockage, processeur, et la batterie d'un appareil d'occasion.
      arrivalOptions: options,
      arrivalBattery: condition === "refurbished" ? batteryHealth : null,
      arrivalBatteryMax: condition === "refurbished" ? batteryHealthMax : null,
      arrivalFeatured: featured,
      name: product.name,
      slug: product.slug,
      minPrice: price,
      brand: product.deviceModel?.brand ?? product.brand?.name ?? null,
      image: colorPhoto ?? product.images[0]?.url ?? null,
      category: product.category,
      inStock: stock > 0,
      hasNew: stock > 0 && condition === "new",
      hasRefurbished: stock > 0 && condition === "refurbished",
      newFrom: stock > 0 && condition === "new" ? price : null,
      refurbishedFrom: stock > 0 && condition === "refurbished" ? price : null,
      newStock: condition === "new" ? stock : 0,
      refurbishedCount: condition === "refurbished" ? stock : 0,
    };
  });
  return { data, pagination: paginationMeta(query.page, query.limit, total) };
}

export async function listProducts(query: ProductListQuery) {
  const filters: Prisma.ProductWhereInput[] = [];
  if (query.category) {
    const categories = Array.isArray(query.category) ? query.category : [query.category];
    filters.push({ category: { slug: { in: categories } } });
  }
  if (query.q) {
    const contains = escapeLike(query.q);
    filters.push({
      OR: [
        { name: { contains, mode: "insensitive" } },
        { deviceModel: { brand: { contains, mode: "insensitive" } } },
        { brand: { name: { contains, mode: "insensitive" } } },
      ],
    });
  }
  if (query.brand === "autres") {
    // La carte « Autres » de la Boutique : les produits sans marque (de la catégorie choisie).
    filters.push({ brandId: null });
  } else if (query.brand) {
    // Avec `category`, c'est la marque de cette catégorie (les deux filtres s'ajoutent).
    filters.push({ brand: { slug: query.brand } });
  }
  if (query.condition) {
    // « affaire » est le mot du magasin ; « reconditionne », l'ancien, reste accepté.
    const condition: Condition = query.condition === "neuf" ? "new" : "refurbished";
    filters.push({ variants: { some: { condition, stock: { gt: 0 }, ...SELLABLE } } });
  }
  if (query.appareils) {
    filters.push({ category: { kind: { in: DEVICE_KINDS } } });
  }
  if (query.enstock) {
    filters.push({ variants: { some: { stock: { gt: 0 }, ...SELLABLE } } });
  }
  if (query.fiche === "complete") {
    filters.push({
      variants: {
        some: { condition: "refurbished", stock: { gt: 0 }, grade: { not: null }, batteryHealth: { not: null }, ...SELLABLE },
      },
    });
  }
  if (query.model) {
    // Le produit de ce modèle, ou un accessoire compatible avec lui.
    filters.push({
      OR: [
        { deviceModel: { slug: query.model } },
        { compatibleModels: { some: { slug: query.model } } },
      ],
    });
  }
  const where: Prisma.ProductWhereInput = { status: "published", AND: filters };
  if (query.sort === "arrivages") {
    return listArrivalVariants(where, query);
  }

  const select = {
    id: true,
    name: true,
    slug: true,
    minPrice: true,
    category: { select: { name: true, slug: true } },
    deviceModel: { select: { brand: true, releaseYear: true } },
    brand: { select: { name: true } },
    images: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
    variants: { where: SELLABLE, select: { condition: true, price: true, stock: true } },
  } satisfies Prisma.ProductSelect;

  let total: number;
  let products: Prisma.ProductGetPayload<{ select: typeof select }>[];
  if (query.sort === "sortie") {
    // Tri en JavaScript : on lit tout le filtre (une catégorie, imposée par le schéma, et
    // au plus RELEASE_SORT_MAX produits pour que la lecture reste bornée), on trie, puis on
    // découpe la page.
    const all = (await prisma.product.findMany({ where, select, take: RELEASE_SORT_MAX })).sort(byRelease);
    const { skip, take } = paginate(query.page, query.limit);
    total = all.length;
    products = all.slice(skip, skip + take);
  } else {
    [total, products] = await prisma.$transaction([
      prisma.product.count({ where }),
      prisma.product.findMany({ where, orderBy: query.reassort ? [{ stockedAt: "desc" }, { id: "desc" }] : SORTS[query.sort], ...paginate(query.page, query.limit), select }),
    ]);
  }

  const data = products.map(({ variants, images, deviceModel, brand, ...product }) => {
    const available = variants.filter((variant) => variant.stock > 0);
    const fresh = variants.filter((variant) => variant.condition === "new");
    const refurbished = variants.filter((variant) => variant.condition === "refurbished");
    return {
      ...product,
      // La petite ligne de la carte : le fabricant du modèle (« Apple » au-dessus
      // d'« iPhone 15 », pas « iPhone » deux fois), sinon le nom de la marque.
      brand: deviceModel?.brand ?? brand?.name ?? null,
      image: images[0]?.url ?? null,
      inStock: available.length > 0,
      hasNew: available.some((variant) => variant.condition === "new"),
      hasRefurbished: available.some((variant) => variant.condition === "refurbished"),
      // Les deux lignes de prix de la carte d'un modèle, et les chiffres de l'étape « neuf ou reconditionné ».
      newFrom: lowestInStock(fresh),
      refurbishedFrom: lowestInStock(refurbished),
      newStock: fresh.reduce((sum, variant) => sum + variant.stock, 0),
      refurbishedCount: refurbished.reduce((sum, variant) => sum + variant.stock, 0),
    };
  });

  return { data, pagination: paginationMeta(query.page, query.limit, total) };
}

export async function getProductBySlug(slug: string) {
  const product = await prisma.product.findFirst({
    where: { slug, status: "published" },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      specs: true,
      minPrice: true,
      category: { select: { name: true, slug: true, kind: true } },
      // La marque de la Boutique (« iPhone »), pour le fil d'Ariane ; null = carte « Autres ».
      brand: { select: { name: true, slug: true } },
      // La marque d'un accessoire (« Anker »), pour le fil d'Ariane ; null = pas de marque.
      maker: { select: { name: true, slug: true } },
      // La série du modèle, pour le fil d'Ariane (Boutique › … › iPhone 18 › iPhone 18 Pro Max).
      // Ses couleurs et leurs photos : l'étape Couleur de la Boutique (05/11).
      deviceModel: {
        select: {
          brand: true,
          name: true,
          slug: true,
          series: { select: { name: true, slug: true } },
          colors: true,
          posterColor: true,
          colorPhotos: { select: { color: true, url: true } },
        },
      },
      compatibleModels: {
        select: { brand: true, name: true, slug: true },
        orderBy: [{ brand: "asc" }, { name: "asc" }],
      },
      images: { orderBy: { position: "asc" }, select: { id: true, url: true } },
      // Les reconditionnés vendus (stock 0) ne s'affichent plus ; les neufs restent,
      // pour montrer « Rupture de stock » sur l'option choisie.
      variants: {
        where: { ...SELLABLE, OR: [{ condition: "new" }, { stock: { gt: 0 } }] },
        orderBy: [{ condition: "asc" }, { price: "asc" }],
        select: {
          reference: true,
          options: true,
          price: true,
          stock: true,
          condition: true,
          grade: true,
          batteryHealth: true,
          batteryHealthMax: true,
          featured: true,
          replacedParts: true,
          defects: true,
          // Les points posés à la main sur le dessin (27/11), pour les valeurs qui ne sont pas dans les listes.
          diagramMarks: true,
          limitations: true,
          compatibleParts: true,
          withBox: true,
          included: true,
          details: true,
          usage: true,
          runs: true,
          warrantyMonths: true,
          origin: true,
          units: { orderBy: { id: "asc" }, select: { reference: true, origin: true, available: true } },
          // Les photos et la vidéo de cet exemplaire (26/11), dans l'ordre choisi au back-office.
          media: { orderBy: { position: "asc" }, select: { kind: true, url: true } },
          // Les téléphones de cette variante d'accessoire (une taille de verre) : la fenêtre de la
          // Boutique y cherche le téléphone du client (12/11).
          compatibleModels: {
            select: { brand: true, name: true, slug: true },
            orderBy: [{ brand: "asc" }, { name: "asc" }],
          },
          gifts: {
            select: {
              quantity: true,
              giftVariant: {
                select: {
                  reference: true,
                  options: true,
                  price: true,
                  stock: true,
                  product: {
                    select: {
                      name: true,
                      images: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!product) {
    throw new AppError(404, "Produit introuvable");
  }

  const { series = null, colors: modelColors = [], colorPhotos = [], posterColor = null, ...deviceModel } = product.deviceModel ?? {};
  return {
    ...product,
    deviceModel: product.deviceModel ? deviceModel : null,
    series,
    // La lueur choisie pour le modèle (affiche de la fiche quand il n'a pas de couleur choisie).
    posterColor,
    // Les couleurs du modèle dans leur ordre, avec leur photo (null : l'icône de la catégorie).
    colors: modelColors.map((name) => ({
      name,
      photoUrl: colorPhotos.find((photo) => photo.color === name)?.url ?? null,
    })),
    // Un lot venu de plusieurs pays (28/12) se présente au client comme une variante par pays : son stock et sa référence.
    // La Boutique propose alors « Origine » comme un choix, sans rien savoir de plus. Une occasion épuisée ne s'affiche pas.
    // `unitReference` : la référence à montrer, seulement quand il reste UN appareil, et c'est la sienne (la référence de la
    // variante, qui sert au panier, peut être celle d'un appareil déjà vendu).
    variants: product.variants.flatMap(({ units, ...variant }) => {
      const only = (list: typeof units) => {
        const free = list.filter((unit) => unit.available);
        return free.length === 1 ? free[0]!.reference : null;
      };
      const groups = originGroups({ origin: variant.origin, units });
      if (groups.length === 0) return [{ ...variant, unitReference: only(units) }];
      return groups
        .filter((group) => variant.condition === "new" || group.stock > 0)
        .map((group) => ({ ...variant, origin: group.origin, reference: group.handle, stock: group.stock, unitReference: only(units.filter((unit) => unit.origin === group.origin)) }));
    }).map(({ gifts, media, ...variant }) => ({
      ...variant,
      // La vignette d'une vidéo est sa couverture Cloudinary ; une photo n'en a pas. Une variante à stock 0 (un neuf épuisé
      // reste affiché, « Rupture de stock », ou un appareil tenu par une commande en cours) ne montre aucun média : ils sont
      // gardés pour le cas où l'article reviendrait en vente, mais plus personne n'a de raison de les voir.
      media: (variant.stock > 0 ? media : []).map((item) => ({ kind: item.kind, url: item.url, posterUrl: item.kind === "video" ? posterOf(item.url) : null })),
      gifts: gifts.map(({ quantity, giftVariant }) => ({
        reference: giftVariant.reference,
        name: giftVariant.product.name,
        options: giftVariant.options,
        price: giftVariant.price,
        quantity,
        image: giftVariant.product.images[0]?.url ?? null,
        available: giftVariant.stock >= quantity,
      })),
    })),
  };
}
