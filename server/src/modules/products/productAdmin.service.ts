import { prisma } from "../../config/db.js";
import { uploadToCloudinary } from "../../config/cloudinary.js";
import type { Prisma, ProductKind } from "../../generated/prisma/client.js";
import { withDeviceRam } from "../../utils/deviceRam.js";
import { AppError } from "../../utils/AppError.js";
import { escapeLike } from "../../utils/escapeLike.js";
import { paginate, paginationMeta } from "../../utils/pagination.js";
import { slugify } from "../../utils/slugify.js";
import { fillSeries } from "../../scripts/lib/series.js";
import { keepMarksOf, NO_MARKS } from "./diagramMarks.js";
import { tierOf } from "./modelTier.js";
import { sortSeries } from "../series/seriesOrder.js";
import { newReferences } from "./reference.js";
import { applyOrigins, type OriginSplit } from "./variantOrigins.js";
import { createUnits } from "./variantUnits.js";
import type { AdminProductListQuery, ProductBody } from "./product.schema.js";
import { addMissingModelColors, alignVariantColors, variantColors } from "../models/modelColors.js";
import { DEVICE_KINDS, SELLABLE, computeMinNewPrice, computeMinPrice, refreshMinPrice } from "./product.service.js";
import { destroyMediaFiles, destroyPhotos, mediaFilesOfVariants } from "./soldMedia.service.js";
import { toMediaView } from "./variantMedia.service.js";

const MAX_IMAGES = 6;

const ADMIN_PRODUCT_SORTS = {
  recent: [{ createdAt: "desc" }, { id: "desc" }],
  "name-asc": [{ name: "asc" }, { id: "asc" }],
  "name-desc": [{ name: "desc" }, { id: "desc" }],
  "stocked-desc": [{ stockedAt: "desc" }, { id: "desc" }],
} satisfies Record<Exclude<AdminProductListQuery["sort"], PriceSort | "range">, Prisma.ProductOrderByWithRelationInput[]>;
type PriceSort = "price-asc" | "price-desc";

// Les filtres qui disent QUELS produits on regarde (recherche, rayon, état). La liste y ajoute le statut, le stock ou
// « à compléter ».
function scopeWhere(query: AdminProductListQuery): Prisma.ProductWhereInput {
  // La recherche du gérant : le nom du produit, ou la référence ou l'IMEI d'une variante (« 51057 », la référence qu'un
  // client donne au téléphone).
  const contains = query.q ? { contains: escapeLike(query.q), mode: "insensitive" as const } : null;
  return {
    category: query.category ? { slug: query.category } : undefined,
    brandId: query.brand,
    deviceModel: query.series ? { seriesId: query.series } : undefined,
    variants: query.condition ? { some: { condition: query.condition } } : undefined,
    OR: contains
      ? [{ name: contains }, { variants: { some: { OR: [{ reference: contains }, { serialNumber: contains }, { units: { some: { reference: contains } } }] } } }]
      : undefined,
  };
}

// En rupture : aucune variante (de l'état demandé) n'a de stock. En stock : au moins une en a.
function stockWhere(stock: "in" | "out", condition: AdminProductListQuery["condition"]): Prisma.ProductWhereInput {
  const inStock: Prisma.ProductVariantWhereInput = { condition, stock: { gt: 0 } };
  return { variants: stock === "in" ? { some: inStock } : { none: inStock } };
}

// À compléter : sans photo, ou (pour le Gérant seulement, le seul à voir les coûts) une variante sans prix d'achat.
function incompleteWhere(seesCosts: boolean): Prisma.ProductWhereInput {
  const noPhoto: Prisma.ProductWhereInput = { images: { none: {} } };
  return seesCosts ? { OR: [noPhoto, { variants: { some: { purchasePrice: null } } }] } : noPhoto;
}

// Une vitrine incomplète : sans photo, sans description ou sans caractéristiques (le même calcul que `missing`).
// Un accessoire n'a pas de caractéristiques à remplir : elles ne lui manquent pas.
const showcaseIncomplete: Prisma.ProductWhereInput = {
  OR: [{ images: { none: {} } }, { description: "" }, { specs: { equals: {} }, category: { kind: { not: "accessory" } } }],
};

// Le prix d'un état dans la liste du Stock (20/12) : le moins cher, et s'il y en a d'autres (« dès »). Les variantes en
// stock d'abord ; en rupture, toutes, pour que le prix reste lisible. Null : aucun exemplaire de cet état.
function priceOf(variants: { condition: string; stock: number; price: number }[], condition: "new" | "refurbished") {
  const all = variants.filter((variant) => variant.condition === condition);
  const inStock = all.filter((variant) => variant.stock > 0);
  const prices = (inStock.length > 0 ? inStock : all).map((variant) => variant.price);
  if (prices.length === 0) return null;
  const from = Math.min(...prices);
  return { from, several: prices.some((price) => price !== from) };
}

// Le tri par prix suit le prix AFFICHÉ (25/12) : le plus haut des deux états en décroissant, le plus bas en croissant, ou celui
// de l'état choisi. Ce prix se calcule sur les variantes, la base ne peut donc pas trier dessus : on lit les prix de tous les
// produits filtrés (quelques centaines), on les range ici, et on ne garde que la page demandée. Sans aucun prix : à la fin.
async function pageByPrice(where: Prisma.ProductWhereInput, sort: PriceSort, { condition, page, limit }: AdminProductListQuery): Promise<number[]> {
  const products = await prisma.product.findMany({
    where,
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: { id: true, variants: { select: { condition: true, stock: true, price: true } } },
  });
  const descending = sort === "price-desc";
  const conditions = condition ? [condition] : (["new", "refurbished"] as const);
  const priced = products.map(({ id, variants }) => {
    const prices = conditions.flatMap((state) => priceOf(variants, state)?.from ?? []);
    return { id, price: prices.length === 0 ? null : descending ? Math.max(...prices) : Math.min(...prices) };
  });
  priced.sort((a, b) => {
    if (a.price === null || b.price === null) return Number(a.price === null) - Number(b.price === null);
    return descending ? b.price - a.price : a.price - b.price;
  });
  const { skip, take } = paginate(page, limit);
  return priced.slice(skip, skip + take).map(({ id }) => id);
}

// Le tri « Par gamme » (26/12, demande de Mehdi), le même que la Boutique (allDevices et findDevices) : par rayon et par marque,
// série par série (l'iPad Pro avant l'iPad, puis la plus récente), et dans chaque série du meilleur modèle au plus simple. La gamme
// se lit dans le nom (modelTier.ts) : la base ne peut pas trier dessus. Le stock et le prix n'y comptent pas.
async function pageByRange(where: Prisma.ProductWhereInput, { page, limit }: AdminProductListQuery): Promise<number[]> {
  const [products, series] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      select: { id: true, name: true, categoryId: true, brand: { select: { position: true, name: true } }, deviceModel: { select: { seriesId: true } } },
    }),
    prisma.series.findMany({ select: { id: true, name: true, models: { select: { releaseYear: true } } } }),
  ]);
  const inOrder = sortSeries(series, ({ name, models }) => ({ name, years: models.map((model) => model.releaseYear) })).sort((a, b) => tierOf(b.name) - tierOf(a.name));
  const seriesAt = new Map(inOrder.map(({ id }, at) => [id, at]));
  const ranked = products.map((product) => {
    const at = seriesAt.get(product.deviceModel?.seriesId ?? 0);
    // Sans série (accessoires, fiche libre) : après les autres de sa marque, par le nom.
    return { ...product, tier: at === undefined ? 0 : tierOf(product.name), seriesAt: at ?? series.length };
  });
  // Une puce Max passe avant une Pro, ce que l'alphabet ne sait pas.
  const sortName = (name: string) => name.replace(/\bMax\b/, "zMax");
  ranked.sort(
    (a, b) =>
      a.categoryId - b.categoryId ||
      (a.brand?.position ?? Number.MAX_SAFE_INTEGER) - (b.brand?.position ?? Number.MAX_SAFE_INTEGER) ||
      (a.brand?.name ?? "").localeCompare(b.brand?.name ?? "", "fr") ||
      a.seriesAt - b.seriesAt ||
      b.tier - a.tier ||
      sortName(b.name).localeCompare(sortName(a.name), "fr", { numeric: true }) ||
      a.id - b.id,
  );
  const { skip, take } = paginate(page, limit);
  return ranked.slice(skip, skip + take).map(({ id }) => id);
}

export async function listAdminProducts(query: AdminProductListQuery, seesCosts = false) {
  const where: Prisma.ProductWhereInput = {
    ...scopeWhere(query),
    status: query.status,
    AND: [
      ...(query.stock ? [stockWhere(query.stock, query.condition)] : []),
      ...(query.incomplete ? [incompleteWhere(seesCosts)] : []),
      ...(query.showcase ? [query.showcase === "incomplete" ? showcaseIncomplete : { NOT: showcaseIncomplete }] : []),
    ],
  };
  const { sort } = query;
  // Les lignes de la page : désignées une par une quand le prix ou la gamme les a rangées, sinon rangées et découpées par la base.
  let picked: number[] | null = null;
  let rows: Pick<Prisma.ProductFindManyArgs, "where" | "orderBy" | "skip" | "take">;
  if (sort === "price-asc" || sort === "price-desc" || sort === "range") {
    picked = sort === "range" ? await pageByRange(where, query) : await pageByPrice(where, sort, query);
    rows = { where: { id: { in: picked } } };
  } else {
    rows = { where, orderBy: ADMIN_PRODUCT_SORTS[sort], ...paginate(query.page, query.limit) };
  }
  const [total, products] = await prisma.$transaction([
    prisma.product.count({ where }),
    prisma.product.findMany({
      ...rows,
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        minPrice: true,
        // Le type d'un accessoire : la Vitrine liste à part ceux qui n'en ont pas.
        brandId: true,
        newPrice: true,
        stockedAt: true,
        // La série et les références : la recherche et les filtres sans réseau du back-office en ont besoin.
        deviceModel: { select: { seriesId: true } },
        description: true,
        specs: true,
        _count: { select: { images: true } },
        category: { select: { name: true, slug: true, kind: true } },
        maker: { select: { id: true, name: true } },
        images: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
        variants: { select: { condition: true, stock: true, price: true, status: true, reference: true, serialNumber: true } },
      },
    }),
  ]);
  // La base rend les lignes désignées dans son ordre à elle : on remet le nôtre.
  const order = picked;
  if (order) products.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  const data = products.map(({ variants, images, description, specs, _count, deviceModel, ...product }) => ({
    ...product,
    seriesId: deviceModel?.seriesId ?? null,
    references: variants.flatMap(({ reference, serialNumber }) => [reference, ...(serialNumber ? [serialNumber] : [])]),
    // Ce qui manque à la vitrine du produit (20/12), pour l'onglet Vitrine : sans le texte entier dans la liste.
    missing: [
      ...(_count.images === 0 ? ["photo"] : []),
      ...(description.trim() ? [] : ["description"]),
      ...(product.category.kind === "accessory" || Object.keys((specs ?? {}) as object).length > 0 ? [] : ["caractéristiques"]),
    ],
    prices: { new: priceOf(variants, "new"), refurbished: priceOf(variants, "refurbished") },
    // Le moins cher des occasions encore en stock (10/12) : le pendant de `newPrice`.
    usedPrice: variants.filter((v) => v.condition === "refurbished" && v.stock > 0).reduce<number | null>((min, v) => (min === null || v.price < min ? v.price : min), null),
    image: images[0]?.url ?? null,
    variantCount: variants.length,
    newStock: variants.filter((v) => v.condition === "new").reduce((sum, v) => sum + v.stock, 0),
    refurbishedAvailable: variants
      .filter((v) => v.condition === "refurbished")
      .reduce((sum, variant) => sum + variant.stock, 0),
  }));
  return { data, pagination: paginationMeta(query.page, query.limit, total) };
}

export async function getAdminProduct(id: number) {
  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      category: { select: { id: true, name: true, slug: true, kind: true } },
      // La série du modèle : le chemin de la fiche (Catalogue › catégorie › marque › série) en fait des liens.
      deviceModel: { select: { id: true, brand: true, name: true, series: { select: { id: true, name: true } } } },
      brand: { select: { id: true, name: true, slug: true, logoUrl: true } },
      maker: { select: { id: true, name: true, slug: true, logoUrl: true } },
      compatibleModels: { select: { id: true, brand: true, name: true } },
      images: { orderBy: { position: "asc" } },
      variants: {
        orderBy: [{ condition: "asc" }, { id: "asc" }],
        include: {
          gifts: { select: { giftVariantId: true, quantity: true } },
          compatibleModels: { select: { id: true }, orderBy: { id: "asc" } },
          // Les photos et la vidéo de la variante (26/11), avec leurs ids : le back-office les retire et les range.
          media: { orderBy: { position: "asc" } },
          // Les appareils encore en stock, un par référence.
          units: { where: { available: true }, orderBy: { id: "asc" }, select: { reference: true, origin: true } },
        },
      },
    },
  });
  if (!product) {
    throw new AppError(404, "Produit introuvable");
  }
  // Le formulaire reçoit les ids des téléphones compatibles de chaque variante.
  return {
    ...product,
    variants: product.variants.map(({ compatibleModels, media, ...variant }) => ({
      ...variant,
      compatibleModelIds: compatibleModels.map((model) => model.id),
      media: media.map(toMediaView),
    })),
  };
}

// Un neuf scellé n'a pas de fiche d'état : on vide ce que le formulaire aurait pu envoyer.
// Aussi utilisé par l'ajout d'un exemplaire depuis la page d'une couleur.
export function withoutDealSheet<V extends ProductBody["variants"][number]>(variant: V): V {
  if (variant.condition === "refurbished") {
    // Un point n'a de sens que pour une valeur encore sur la fiche : retirer une pièce ou un défaut retire son point.
    return { ...variant, diagramMarks: keepMarksOf(variant.diagramMarks, variant) };
  }
  return {
    ...variant,
    grade: null,
    batteryHealth: null,
    batteryHealthMax: null,
    replacedParts: [],
    compatibleParts: [],
    defects: [],
    diagramMarks: NO_MARKS,
    limitations: [],
    withBox: null,
    serialNumber: null,
  };
}

// Le code de chaque variante (12/12, à la place de l'ancienne référence) : celui que le formulaire a rempli, sinon celui qu'elle avait déjà,
// sinon le numéro suivant de sa famille (SMART0157, TAB0015…), comme le script `variants:number`.
export async function withReferences<V extends { id?: number; reference: string | null }>(
  variants: V[],
  kind: ProductKind,
  productId?: number,
): Promise<(Omit<V, "reference"> & { reference: string })[]> {
  const known = new Map<number, string>();
  if (productId) {
    const rows = await prisma.productVariant.findMany({ where: { productId }, select: { id: true, reference: true } });
    for (const row of rows) known.set(row.id, row.reference);
  }
  const blank = variants.filter((variant) => !variant.reference && !(variant.id && known.has(variant.id)));
  const fresh = await newReferences(prisma, kind, blank.length);
  let next = 0;
  return variants.map((variant) => ({
    ...variant,
    reference: variant.reference ?? (variant.id ? known.get(variant.id) : undefined) ?? fresh[next++]!,
  }));
}

// Les règles qui dépendent de la base (catégorie, modèle, cadeaux) : Zod a déjà
// vérifié la forme, le service vérifie le sens. Renvoie les données nettoyées.
async function checkRules(input: ProductBody, productId?: number) {
  const category = await prisma.category.findUnique({ where: { id: input.categoryId } });
  if (!category) {
    throw new AppError(400, "Catégorie inconnue");
  }
  const isDevice = DEVICE_KINDS.includes(category.kind);

  let deviceModelId: number | null = null;
  let modelName = "";
  if (isDevice) {
    if (!input.deviceModelId) {
      throw new AppError(400, "Choisissez le modèle de l'appareil");
    }
    const model = await prisma.deviceModel.findUnique({ where: { id: input.deviceModelId } });
    if (!model || model.kind !== category.kind) {
      throw new AppError(400, "Ce modèle ne correspond pas à la catégorie");
    }
    deviceModelId = model.id;
    modelName = model.name;
    // Un modèle n'a qu'une fiche : la page d'une couleur du back-office ajoute toujours
    // dans celle-là (étape Couleur, 05/11). L'index unique de la base le garantit aussi.
    const taken = await prisma.product.findFirst({
      where: { deviceModelId: model.id, ...(productId ? { id: { not: productId } } : {}) },
      select: { id: true },
    });
    if (taken) {
      throw new AppError(409, "Ce modèle a déjà sa fiche produit");
    }
  }

  if (!isDevice && input.variants.some((variant) => variant.condition === "refurbished")) {
    throw new AppError(400, "Le reconditionné est réservé aux appareils");
  }

  // Chaque appareil annonce sa garantie (3 à 12 mois chez DropZone) ; un accessoire, pas forcément.
  if (isDevice && input.variants.some((variant) => variant.warrantyMonths === null)) {
    throw new AppError(400, "Indiquez la garantie de chaque appareil, en mois");
  }

  // Une référence du magasin désigne un seul appareil, dans tout le catalogue. L'index
  // unique de la base le garantit aussi ; ici, le gérant reçoit un message clair.
  const typed = input.variants.flatMap((variant) => (variant.reference ? [variant.reference] : []));
  if (typed.length > 0) {
    const taken = await prisma.productVariant.findFirst({
      where: { reference: { in: typed }, ...(productId ? { productId: { not: productId } } : {}) },
      select: { reference: true },
    });
    if (taken) {
      // Un envoi peut porter plusieurs références : le message dit laquelle.
      throw new AppError(409, `La référence ${taken.reference} est déjà utilisée`);
    }
  }

  if (typed.length > 0) {
    // Sur cette fiche, l'appareil qui porte la référence de sa variante la suit (vérifiée plus haut avec les variantes), et ceux
    // d'une variante retirée partent avec elle. Tout autre appareil garde sa référence pour lui.
    const units = await prisma.variantUnit.findMany({ where: { reference: { in: typed } }, select: { reference: true, variantId: true, variant: { select: { reference: true, productId: true } } } });
    const kept = new Set(input.variants.map((variant) => variant.id));
    const unit = units.find((found) => found.variant.productId !== productId || (kept.has(found.variantId) && found.reference !== found.variant.reference));
    if (unit) {
      throw new AppError(409, `La référence ${unit.reference} est déjà utilisée`);
    }
  }

  // Un IMEI ou un numéro de série désigne un seul appareil : même message clair que pour la référence.
  const serials = input.variants.flatMap((variant) => (variant.serialNumber ? [variant.serialNumber] : []));
  if (serials.length > 0) {
    const takenSerial = await prisma.productVariant.findFirst({
      where: { serialNumber: { in: serials }, ...(productId ? { productId: { not: productId } } : {}) },
      select: { serialNumber: true },
    });
    if (takenSerial) {
      throw new AppError(409, `Le numéro ${takenSerial.serialNumber} est déjà celui d'un autre appareil`);
    }
  }

  // Les marques sont rangées par catégorie : « iPhone » des Smartphones ne va pas sur une coque.
  if (input.brandId) {
    const brand = await prisma.brand.findUnique({ where: { id: input.brandId }, select: { categoryId: true } });
    if (!brand || brand.categoryId !== input.categoryId) {
      throw new AppError(400, "Cette marque n'appartient pas à la catégorie");
    }
  }

  // La marque d'un accessoire (Anker dans Chargeurs) : seulement pour un accessoire, et dans le
  // type du produit, qui est sa « marque » (brandId).
  if (input.makerId) {
    if (category.kind !== "accessory") {
      throw new AppError(400, "Seul un accessoire a une marque d'accessoire");
    }
    if (!input.brandId) {
      throw new AppError(400, "Choisissez le type de l'accessoire avant sa marque");
    }
    const maker = await prisma.accessoryMaker.findUnique({ where: { id: input.makerId }, select: { typeId: true } });
    if (!maker || maker.typeId !== input.brandId) {
      throw new AppError(400, "Cette marque n'appartient pas au type du produit");
    }
  }

  // Les articles offerts : des variantes d'accessoires neuves, jamais la variante elle-même.
  const giftIds = [...new Set(input.variants.flatMap((v) => v.gifts.map((g) => g.giftVariantId)))];
  if (giftIds.length > 0) {
    const gifts = await prisma.productVariant.findMany({
      where: { id: { in: giftIds } },
      select: {
        id: true,
        productId: true,
        condition: true,
        status: true,
        product: { select: { status: true, category: { select: { kind: true } } } },
      },
    });
    const valid = gifts.filter(
      (gift) =>
        gift.condition === "new" &&
        gift.status === "published" &&
        gift.product.status === "published" &&
        gift.product.category.kind === "accessory" &&
        gift.productId !== productId,
    );
    if (valid.length !== giftIds.length) {
      throw new AppError(400, "Un article offert doit être un accessoire neuf d'un autre produit");
    }
  }

  // Les téléphones compatibles d'une variante n'ont de sens que pour un accessoire.
  const shaped = input.variants
    .map(withoutDealSheet)
    // Un lot de plusieurs pays n'a pas d'origine à lui ; un seul pays redevient l'origine de la variante. Un accessoire n'a pas
    // d'appareils : rien à répartir.
    .map((variant) => {
      const origins = isDevice ? variant.origins : [];
      return { ...variant, origins: origins.length > 1 ? origins : [], origin: origins.length > 1 ? null : (origins[0]?.origin ?? variant.origin) };
    })
    .map((variant) => (category.kind === "accessory" ? variant : { ...variant, compatibleModelIds: [] }));
  const variants = await withReferences(shaped, category.kind, productId);
  const modelIds = [...new Set(variants.flatMap((variant) => variant.compatibleModelIds))];
  if (modelIds.length > 0 && (await prisma.deviceModel.count({ where: { id: { in: modelIds } } })) !== modelIds.length) {
    throw new AppError(400, "Un modèle compatible n'existe pas");
  }

  return {
    deviceModelId,
    isDevice,
    kind: category.kind,
    // Un verre (ses variantes ont des téléphones) : la fiche va sur l'ensemble des téléphones de
    // ses tailles, recalculé à chaque enregistrement (« les accessoires d'un modèle » suivent).
    // Sinon (une coque), ceux choisis pour la fiche dans le formulaire.
    compatibleModelIds: category.kind !== "accessory" ? [] : modelIds.length > 0 ? modelIds : input.compatibleModelIds,
    variants: variants.map((variant) => ({ ...variant, options: withDeviceRam(category.kind, modelName, variant.options) })),
  };
}

export async function uniqueSlug(name: string): Promise<string> {
  const base = slugify(name) || "produit";
  let slug = base;
  for (let n = 2; await prisma.product.findUnique({ where: { slug }, select: { id: true } }); n++) {
    slug = `${base}-${n}`;
  }
  return slug;
}

function variantData(variant: Awaited<ReturnType<typeof checkRules>>["variants"][number]) {
  const { id: _id, gifts: _gifts, compatibleModelIds: _models, loadedStock: _loadedStock, removedReferences: _removed, origins: _origins, ...data } = variant;
  return data;
}

// Une occasion dit si elle a sa boîte. Celles importées d'une annonce qui n'en parlait pas (`unknown`) peuvent le rester :
// les exiger toutes d'un coup empêchait d'en corriger une seule (15/12). Une réponse donnée ne s'efface pas.
function checkBoxes(variants: ProductBody["variants"], unknown = new Set<number>()) {
  const missing = variants.find((variant) => variant.condition === "refurbished" && variant.withBox === null && !(variant.id && unknown.has(variant.id)));
  if (missing) {
    throw new AppError(400, `Dites si l'occasion ${missing.reference ?? ""} a sa boîte d'origine`.replace("  ", " "));
  }
}

export async function createProduct(input: ProductBody) {
  checkBoxes(input.variants);
  const rules = await checkRules(input);
  const slug = await uniqueSlug(input.name);
  return prisma.$transaction(async (tx) => {
    const product = await tx.product.create({
      data: {
        name: input.name,
        slug,
        description: input.description,
        categoryId: input.categoryId,
        deviceModelId: rules.deviceModelId,
        brandId: input.brandId,
        makerId: input.makerId,
        specs: input.specs,
        status: input.status,
        // Les prix affichés ne comptent que les variantes publiées (23/11).
        minPrice: computeMinPrice(rules.variants.filter((variant) => variant.status === "published")),
        newPrice: computeMinNewPrice(rules.variants.filter((variant) => variant.status === "published")),
        compatibleModels: { connect: rules.compatibleModelIds.map((id) => ({ id })) },
        variants: {
          create: rules.variants.map((variant) => ({
            ...variantData(variant),
            gifts: { create: variant.gifts },
            compatibleModels: { connect: variant.compatibleModelIds.map((id) => ({ id })) },
          })),
        },
      },
      select: { id: true, slug: true, variants: { select: { id: true, reference: true, stock: true }, orderBy: { id: "asc" } } },
    });
    if (rules.isDevice) {
      // Les variantes reviennent dans l'ordre où elles ont été écrites.
      for (const [index, variant] of product.variants.entries()) {
        await createUnits(tx, variant, rules.kind, variant.stock);
        if (rules.variants[index]!.origins.length > 0) await applyOrigins(tx, variant.id, rules.variants[index]!.origins);
      }
    }
    // Une couleur que le modèle n'a pas encore devient une de ses couleurs (étape Couleur).
    if (rules.deviceModelId) {
      const colors = await addMissingModelColors(tx, rules.deviceModelId, variantColors(rules.variants));
      await alignVariantColors(tx, product.id, colors);
      // Un modèle encore sans série (ajouté sans produit, comme les « 5G » du 29/12) est rangé dès son premier produit : sinon
      // l'appareil mis au stock n'apparaîtrait pas dans la Boutique.
      await fillSeries(tx, [rules.deviceModelId]);
    }
    return { id: product.id, slug: product.slug };
  }, { timeout: 60_000 });
}

// Le slug ne change pas : une adresse partagée sur Instagram doit rester valable.
// `keepCosts` (13/12) : hors du compte du Gérant, un prix d'achat vide veut dire « pas reçu », jamais « à effacer ».
export async function updateProduct(id: number, input: ProductBody, { keepCosts = false } = {}) {
  const existing = await prisma.product.findUnique({
    where: { id },
    select: { variants: { select: { id: true, origin: true, stock: true, reference: true, serialNumber: true, condition: true, withBox: true, status: true } } },
  });
  if (!existing) {
    throw new AppError(404, "Produit introuvable");
  }
  // Aucune variante reçue : accepté seulement pour une fiche qui n'en a pas, sinon elles seraient toutes supprimées.
  if (input.variants.length === 0 && existing.variants.length > 0) {
    throw new AppError(400, "Au moins une variante");
  }
  checkBoxes(input.variants, new Set(existing.variants.filter((variant) => variant.condition === "refurbished" && variant.withBox === null).map((variant) => variant.id)));
  const rules = await checkRules(input, id);
  const existingIds = new Set(existing.variants.map((variant) => variant.id));
  const keptIds = rules.variants.flatMap((variant) => (variant.id ? [variant.id] : []));
  if (keptIds.some((variantId) => !existingIds.has(variantId))) {
    throw new AppError(400, "Une variante n'appartient pas à ce produit");
  }
  // Un arrivage (12/11) : une variante nouvelle, ou une variante dont le stock augmente. Le produit
  // remonte alors en tête des derniers arrivages de l'accueil.
  const oldStock = new Map(existing.variants.map((variant) => [variant.id, variant.stock]));
  // Une variante remise en ligne après un brouillon en est un aussi (26/12, demande de Mehdi).
  const drafts = new Set(existing.variants.filter((variant) => variant.status === "draft").map((variant) => variant.id));
  const isArrival = (variant: { id?: number; stock: number; status: string }) =>
    !variant.id || variant.stock > (oldStock.get(variant.id) ?? 0) || (variant.status === "published" && drafts.has(variant.id));
  const arrived = rules.variants.some(isArrival);
  const stockedAt = arrived ? new Date() : undefined;
  // Les variantes retirées du formulaire : leurs fichiers Cloudinary se lisent AVANT, la cascade de la base efface les lignes.
  const removedMedia = await mediaFilesOfVariants({ productId: id, id: { notIn: keptIds } });

  const result = await prisma.$transaction(async (tx) => {
    // Le stock a-t-il bougé depuis l'ouverture de la fiche (13/12) ? FOR UPDATE bloque les variantes jusqu'à la fin de la
    // transaction : une vente ne peut pas se glisser entre ce contrôle et l'écriture.
    const current = await tx.$queryRaw<{ id: number; stock: number; reference: string }[]>`
      SELECT id, stock, reference FROM product_variants WHERE product_id = ${id} FOR UPDATE`;
    const now = new Map(current.map((row) => [row.id, row]));
    for (const variant of rules.variants) {
      const row = variant.id ? now.get(variant.id) : undefined;
      if (row && variant.loadedStock !== undefined && variant.loadedStock !== row.stock) {
        throw new AppError(
          409,
          `Le stock de ${row.reference} a changé (${row.stock} maintenant) pendant que la fiche était ouverte. Rien n'est enregistré : recharge la page.`,
        );
      }
    }
    // Une variante à appareils : son stock monte en créant des références ; il ne baisse qu'en disant lesquels on retire.
    for (const variant of rules.variants) {
      if (variant.id && variant.removedReferences.length > 0) {
        await tx.variantUnit.deleteMany({ where: { variantId: variant.id, available: true, reference: { in: variant.removedReferences } } });
      }
    }
    const unitCounts = await tx.variantUnit.groupBy({ by: ["variantId", "available"], where: { variantId: { in: [...now.keys()] } }, _count: true });
    const hasUnits = new Set(unitCounts.map((row) => row.variantId));
    const freeUnits = new Map(unitCounts.filter((row) => row.available).map((row) => [row.variantId, row._count]));
    for (const variant of rules.variants) {
      const row = variant.id ? now.get(variant.id) : undefined;
      if (row && hasUnits.has(row.id) && variant.stock < (freeUnits.get(row.id) ?? 0)) {
        throw new AppError(400, `${row.reference} a une référence par appareil : retire l'appareil voulu au lieu de baisser le stock`);
      }
    }
    // Les variantes retirées du formulaire sont supprimées. Les commandes passées
    // n'en dépendent pas : elles ont recopié la référence, le nom et le prix.
    await tx.productVariant.deleteMany({ where: { productId: id, id: { notIn: keptIds } } });
    // La référence et la référence sont uniques : échanger ou décaler ceux de deux variantes du même produit (la référence de l'une
    // devient celui que l'autre quittait) heurtait l'unicité à la première mise à jour, quel que soit l'ordre. On met
    // d'abord à l'écart ceux qui changent (une valeur en minuscules, jamais un vrai référence), puis le tour suivant pose les vraies.
    const before = new Map(existing.variants.map((variant) => [variant.id, variant]));
    for (const variant of rules.variants) {
      const old = variant.id ? before.get(variant.id) : undefined;
      const referenceMoves = old !== undefined && old.reference !== variant.reference;
      const serialMoves = old !== undefined && old.serialNumber !== null && old.serialNumber !== (variant.serialNumber ?? null);
      if (old && (referenceMoves || serialMoves)) {
        // L'appareil qui porte la référence de la variante la suit, avec la même mise à l'écart.
        if (referenceMoves) await tx.variantUnit.updateMany({ where: { variantId: old.id, reference: old.reference, available: true }, data: { reference: `tmp-${old.id}` } });
        await tx.productVariant.update({
          where: { id: old.id },
          data: {
            ...(referenceMoves ? { reference: `tmp-${old.id}` } : {}),
            ...(old.serialNumber !== null ? { serialNumber: null } : {}),
          },
        });
      }
    }
    // Les appareils se créent une fois TOUTES les variantes écrites : sinon la référence réservée à la couleur suivante d'un lot
    // était donnée à un appareil de la couleur d'avant.
    const toFill: { variant: { id: number; reference: string }; count: number; origins: OriginSplit }[] = [];
    for (const variant of rules.variants) {
      if (variant.id) {
        // Le pays que les appareils avaient par leur variante s'écrit sur eux avant qu'elle le perde.
        const previous = before.get(variant.id)?.origin;
        if (variant.origins.length > 0 && previous) {
          await tx.variantUnit.updateMany({ where: { variantId: variant.id, origin: null }, data: { origin: previous } });
        }
        // Revenu à un seul pays : les appareils en stock reprennent celui de la variante.
        if (variant.origins.length === 0 && variant.origin) {
          await tx.variantUnit.updateMany({ where: { variantId: variant.id, available: true }, data: { origin: null } });
        }
        await tx.productVariant.update({
          where: { id: variant.id },
          data: {
            ...variantData(variant),
            ...(keepCosts && variant.purchasePrice === null ? { purchasePrice: undefined } : {}),
            ...(isArrival(variant) && stockedAt ? { stockedAt } : {}),
            gifts: { deleteMany: {}, create: variant.gifts },
            compatibleModels: { set: variant.compatibleModelIds.map((modelId) => ({ id: modelId })) },
          },
        });
        await tx.variantUnit.updateMany({ where: { variantId: variant.id, reference: `tmp-${variant.id}` }, data: { reference: variant.reference } });
        // Chaque appareil en stock a sa référence, ceux d'avant le 27/12 aussi à leur premier enregistrement.
        toFill.push({ variant: { id: variant.id, reference: variant.reference }, count: variant.stock - (freeUnits.get(variant.id) ?? 0), origins: variant.origins });
      } else {
        const added = await tx.productVariant.create({
          data: {
            ...variantData(variant),
            productId: id,
            stockedAt: stockedAt ?? new Date(),
            gifts: { create: variant.gifts },
            compatibleModels: { connect: variant.compatibleModelIds.map((modelId) => ({ id: modelId })) },
          },
          select: { id: true, reference: true, stock: true },
        });
        toFill.push({ variant: added, count: added.stock, origins: variant.origins });
      }
    }
    if (rules.isDevice) {
      for (const { variant, count, origins } of toFill) {
        await createUnits(tx, variant, rules.kind, count);
        if (origins.length > 0) await applyOrigins(tx, variant.id, origins);
      }
    }
    await tx.product.update({
      where: { id },
      data: {
        name: input.name,
        description: input.description,
        categoryId: input.categoryId,
        deviceModelId: rules.deviceModelId,
        brandId: input.brandId,
        makerId: input.makerId,
        specs: input.specs,
        status: input.status,
        compatibleModels: { set: rules.compatibleModelIds.map((modelId) => ({ id: modelId })) },
        ...(stockedAt ? { stockedAt } : {}),
      },
    });
    await refreshMinPrice(tx, [id]);
    if (rules.deviceModelId) {
      const colors = await addMissingModelColors(tx, rules.deviceModelId, variantColors(rules.variants));
      await alignVariantColors(tx, id, colors);
    }
    return { id };
  }, { timeout: 60_000 });
  await destroyMediaFiles(removedMedia);
  return result;
}

export async function deleteProduct(id: number) {
  // Les fichiers des variantes se lisent AVANT : la cascade de la base efface les lignes qui les nomment.
  const variantMedia = await mediaFilesOfVariants({ productId: id });
  const product = await prisma.product.delete({
    where: { id },
    select: { images: { select: { publicId: true } } },
  });
  await destroyPhotos(product.images.map((image) => image.publicId));
  await destroyMediaFiles(variantMedia);
}

export async function addImage(productId: number, file: Express.Multer.File | undefined) {
  if (!file) {
    throw new AppError(400, "Aucune image reçue (champ « image »)");
  }
  const count = await prisma.productImage.count({ where: { productId } });
  if (count >= MAX_IMAGES) {
    throw new AppError(409, `${MAX_IMAGES} images au maximum par produit`);
  }
  const uploaded = await uploadToCloudinary(file.buffer);
  return prisma.productImage.create({
    data: { productId, url: uploaded.url, publicId: uploaded.publicId, position: count },
  });
}

// Changer la photo principale d'un produit d'un clic (24/11) : la nouvelle photo prend la place de l'ancienne (même
// position), qui est supprimée ; le nombre de photos ne change pas, donc la limite n'est pas en jeu. Sans photo, la
// nouvelle devient la première. L'ancienne est retirée de Cloudinary après coup : un échec là ne casse pas la
// fiche, il est réessayé plus tard.
export async function replaceMainImage(productId: number, file: Express.Multer.File | undefined) {
  if (!file) {
    throw new AppError(400, "Aucune image reçue (champ « image »)");
  }
  const product = await prisma.product.findUnique({ where: { id: productId }, select: { id: true } });
  if (!product) {
    throw new AppError(404, "Produit introuvable");
  }
  const main = await prisma.productImage.findFirst({ where: { productId }, orderBy: { position: "asc" } });
  const uploaded = await uploadToCloudinary(file.buffer);
  const created = await prisma.$transaction(async (tx) => {
    if (main) {
      await tx.productImage.delete({ where: { id: main.id } });
    }
    return tx.productImage.create({
      data: { productId, url: uploaded.url, publicId: uploaded.publicId, position: main?.position ?? 0 },
    });
  });
  await destroyPhotos([main?.publicId]);
  return created;
}

export async function removeImage(productId: number, imageId: number) {
  const image = await prisma.productImage.findFirst({ where: { id: imageId, productId } });
  if (!image) {
    throw new AppError(404, "Image introuvable");
  }
  await prisma.productImage.delete({ where: { id: image.id } });
  await destroyPhotos([image.publicId]);
}

// Les variantes qu'on peut offrir dans une affaire : les accessoires neufs. Avec leur type (Coques, Verres incassables…),
// leur marque dans le type et leur photo (29/11, demande de Mehdi) : la fenêtre du choix du cadeau les trie comme la Boutique.
// Dans l'ordre de la Boutique : les types, puis les marques, puis le nom.
export async function listGiftOptions() {
  const variants = await prisma.productVariant.findMany({
    // Un accessoire en brouillon (23/11) n'est pas proposé comme cadeau : il ne serait pas offert à la commande.
    where: { condition: "new", ...SELLABLE, product: { status: "published", category: { kind: "accessory" } } },
    orderBy: [
      { product: { brand: { position: "asc" } } },
      { product: { maker: { position: "asc" } } },
      { product: { name: "asc" } },
      { price: "asc" },
    ],
    select: {
      id: true,
      reference: true,
      options: true,
      price: true,
      stock: true,
      product: {
        select: {
          id: true,
          name: true,
          images: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
          brand: { select: { name: true, slug: true } },
          maker: { select: { name: true, slug: true, logoUrl: true } },
        },
      },
    },
  });
  return variants.map(({ product, options, ...variant }) => {
    const details = Object.values(options as Record<string, string>).join(", ");
    return {
      ...variant,
      label: details ? `${product.name} (${details})` : product.name,
      productId: product.id,
      productName: product.name,
      details,
      image: product.images[0]?.url ?? null,
      type: product.brand,
      maker: product.maker,
    };
  });
}
