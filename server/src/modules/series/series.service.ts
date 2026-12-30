import { prisma } from "../../config/db.js";
import type { Condition, Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import { SELLABLE, colorPhotoOf, lowestInStock } from "../products/product.service.js";
import { sortSeries } from "./seriesOrder.js";

type VariantLite = { condition: Condition; price: number; stock: number; options: Prisma.JsonValue };
// Une variante avec sa référence (de quoi ouvrir la fiche directement sur elle) et l'état d'une occasion.
type Unit = VariantLite & {
  reference: string;
  batteryHealth: number | null;
  grade: number | null;
  defects: string[];
  replacedParts: string[];
  limitations: string[];
  withBox: boolean | null;
  usage: string | null;
};
type Color = { name: string; inStock: boolean };

// Les couleurs d'un modèle, dans l'ordre d'apparition : toutes celles du neuf (même
// épuisées, pour les barrer) et celles des affaires en stock. Une affaire vendue a quitté
// la boutique : sa couleur ne s'affiche plus.
export function colorsOf(variants: VariantLite[]): Color[] {
  const colors = new Map<string, boolean>();
  for (const variant of variants) {
    if (variant.condition === "refurbished" && variant.stock <= 0) {
      continue;
    }
    const color = (variant.options as Record<string, string> | null)?.Couleur;
    if (color) {
      colors.set(color, (colors.get(color) ?? false) || variant.stock > 0);
    }
  }
  return [...colors].map(([name, inStock]) => ({ name, inStock }));
}

// La couleur de la lueur : celle choisie par le gérant si c'est une couleur officielle du
// modèle, sinon la première couleur officielle (null : lueur neutre). Le stock n'y est pour
// rien (décision de Mehdi du 05/11 : avant, c'était la première couleur en stock).
export function resolvePosterColor(chosen: string | null, officialColors: string[]): string | null {
  return chosen && officialColors.includes(chosen) ? chosen : (officialColors[0] ?? null);
}

// Les caractéristiques les plus parlantes d'abord. JSONB ne garde pas l'ordre de saisie
// (il range les clés par longueur) : sans cet ordre, l'affiche montrerait « Puce » avant
// « Écran » et oublierait « Appareil photo », clé trop longue.
const SPEC_ORDER = [
  "Écran",
  "Puce",
  "Processeur",
  // Juste après le processeur : sur l'affiche d'une série de PC, c'est la ligne qui compte.
  "Carte graphique",
  "Appareil photo",
  "Batterie",
  "Autonomie",
  "RAM",
  "Stockage",
  "Connecteur",
  "Ports",
];

// Ce qui change d'une variante de PC à l'autre (06/12, demande de Mehdi) : l'affiche d'un MODÈLE de PC ne le montre pas, il
// est propre à chaque variante et se lit à l'étape d'après, sur la variante du neuf ou de l'occasion. L'affiche garde ce
// que tout PC de ce modèle a de base (écran, ports, autonomie, clavier…).
const LAPTOP_VARIANT_SPECS = [
  "Processeur",
  "Détail du processeur",
  "Carte graphique",
  "Graphique intégré",
  "Mémoire graphique",
  "RAM",
  "Type de mémoire",
  "Stockage",
];

export function posterSpecs(specs: Record<string, string>, count = 4, kind?: string): [string, string][] {
  const rank = (key: string) => {
    const index = SPEC_ORDER.indexOf(key);
    return index === -1 ? SPEC_ORDER.length : index;
  };
  return Object.entries(specs)
    .filter(([key]) => kind !== "laptop" || !LAPTOP_VARIANT_SPECS.includes(key))
    .sort(([a], [b]) => rank(a) - rank(b))
    .slice(0, count);
}

// Ce qu'il faut lire d'une série : ses modèles dans l'ordre de l'affiche, et pour chacun
// son produit publié (le plus ancien s'il y en a plusieurs), sa photo et ses variantes.
const SERIES_SELECT = {
  name: true,
  slug: true,
  coverUrl: true,
  brand: { select: { name: true, slug: true, category: { select: { name: true, slug: true, kind: true } } } },
  models: {
    orderBy: [{ seriesPosition: "asc" }, { id: "asc" }],
    select: {
      name: true,
      brand: true,
      releaseYear: true,
      colors: true,
      posterColor: true,
      colorPhotos: { select: { color: true, url: true } },
      products: {
        where: { status: "published" },
        orderBy: { id: "asc" },
        take: 1,
        select: {
          name: true,
          slug: true,
          specs: true,
          images: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
          variants: { where: SELLABLE, orderBy: { id: "asc" }, select: { reference: true, condition: true, price: true, stock: true, options: true, batteryHealth: true, grade: true, defects: true, replacedParts: true, limitations: true, withBox: true, usage: true } },
        },
      },
    },
  },
} satisfies Prisma.SeriesSelect;

type SeriesRow = Prisma.SeriesGetPayload<{ select: typeof SERIES_SELECT }>;

// L'usage d'un PC portable (« Gaming »…) ; null quand la fiche n'en a pas (téléphones).
const usageOf = (specs: Prisma.JsonValue): string | null => (specs as Record<string, string> | null)?.["Usage"] || null;

// Les prix des appareils en stock, sans doublon : le catalogue du comptoir s'en sert pour le filtre par budget (17/12). Le
// seul « à partir de » ne suffirait pas : une série à 50 000 et 150 000 DA n'a rien à 80 000.
export const stockPrices = (variants: VariantLite[]): number[] =>
  [...new Set(variants.filter((variant) => variant.stock > 0).map((variant) => variant.price))].sort((a, b) => a - b);

// Ce qu'il faut savoir d'une occasion pour la choisir sur sa carte (24/12, demande de Mehdi) : deux appareils du même stockage n'ont pas le
// même prix parce que l'un a des pièces changées. Ce qui n'est pas renseigné n'est pas envoyé.
const stateOf = ({ batteryHealth, grade, defects, replacedParts, limitations, withBox }: Unit) => ({
  ...(batteryHealth ? { battery: batteryHealth } : {}),
  ...(grade === null ? {} : { grade }),
  defects: defects.length,
  parts: replacedParts.length,
  ...(limitations.length > 0 ? { limitations } : {}),
  ...(withBox ? { withBox } : {}),
});

// Les offres en stock d'un appareil, de la moins chère à la plus chère (24/12) : la recherche par usage et budget de la
// Boutique juge chaque appareil sur elles, et sa carte montre celles de la couleur choisie.
const stockOffers = ({ prices }: { prices: Unit[] }) =>
  prices
    .filter((unit) => unit.stock > 0)
    .sort((a, b) => a.price - b.price || a.reference.localeCompare(b.reference))
    .map((unit) => ({ condition: unit.condition, price: unit.price, reference: unit.reference, options: unit.options, ...(unit.usage ? { usage: unit.usage } : {}), ...(unit.condition === "refurbished" ? stateOf(unit) : {}) }));

// Les ronds de la carte (24/12, demande de Mehdi) : toutes les couleurs du modèle, celles sans stock comprises (barrées), dans
// l'ordre du Catalogue comme sur la page des couleurs. Une couleur en stock oubliée dans le Catalogue vient à la fin.
const deviceColors = ({ colors, prices, colorPhotos }: { colors: string[]; prices: Unit[]; colorPhotos: { color: string; url: string }[] }) =>
  [...new Set([...colors, ...colorsOf(prices).flatMap(({ name, inStock }) => (inStock ? [name] : []))])].map((name) => {
    const image = colorPhotoOf(colorPhotos, { Couleur: name });
    return { name, ...(image ? { image } : {}) };
  });

// La photo de chaque couleur officielle, pour choisir l'appareil d'un client au back-office (30/12). Rien si aucune photo.
const officialPhotos = ({ colors, colorPhotos }: { colors: string[]; colorPhotos: { color: string; url: string }[] }) => {
  const photos = colors.flatMap((name) => {
    const url = colorPhotoOf(colorPhotos, { Couleur: name });
    return url ? [[name, url]] : [];
  });
  return photos.length > 0 ? { colorPhotos: Object.fromEntries(photos) as Record<string, string> } : {};
};

// Tous les modèles de la série, dans l'ordre du Catalogue, prêts pour l'affiche. Un modèle
// sans produit publié (aucune fiche, ou un brouillon) reste à sa place, grisé et sans lien,
// comme une carte Neuf ou Affaire barrée (règle de Mehdi du 05/11) : `onSale` vaut false,
// et rien de la fiche ne sort (un brouillon peut avoir une photo ou un prix provisoires).
// Les couleurs et la lueur sont des faits du modèle (ses couleurs officielles dans le monde,
// la lueur choisie par le gérant), pas du stock : elles s'affichent dans les deux cas.
function posterModels(series: SeriesRow) {
  return series.models.map((model) => {
    const colors = model.colors;
    const posterColor = resolvePosterColor(model.posterColor, colors);
    const product = model.products[0];
    if (!product) {
      return {
        name: model.name,
        maker: model.brand,
        colorPhotos: model.colorPhotos,
        releaseYear: model.releaseYear,
        productName: null,
        productSlug: null,
        image: null,
        usage: null,
        specs: [] as [string, string][],
        deviceSpecs: [] as [string, string][],
        colors,
        newFrom: null,
        dealFrom: null,
        soldOut: true,
        onSale: false,
        posterColor,
        prices: [] as Unit[],
      };
    }
    const newFrom = lowestInStock(product.variants.filter((variant) => variant.condition === "new"));
    const dealFrom = lowestInStock(product.variants.filter((variant) => variant.condition === "refurbished"));
    return {
      name: model.name,
      maker: model.brand,
      colorPhotos: model.colorPhotos,
      releaseYear: model.releaseYear,
      productName: product.name,
      productSlug: product.slug,
      image: product.images[0]?.url ?? null,
      usage: usageOf(product.specs),
      specs: posterSpecs(product.specs as Record<string, string>, series.brand.category.kind === "phone" ? 5 : 4, series.brand.category.kind),
      // La Boutique choisit elle-même ce qu'elle montre d'un PC : il lui faut plus que les quatre lignes d'une affiche.
      deviceSpecs: posterSpecs(product.specs as Record<string, string>, series.brand.category.kind === "phone" ? 5 : 12, series.brand.category.kind),
      colors,
      newFrom,
      dealFrom,
      soldOut: newFrom === null && dealFrom === null,
      onSale: true,
      posterColor,
      prices: product.variants,
    };
  });
}

// Les séries d'une marque, de la plus récente à la plus ancienne (l'année la plus haute
// de ses modèles), puis par nom. Une série où aucun modèle n'est en vente n'apparaît pas ;
// ses modèles pas encore en vente sont cités avec les autres.
export async function listSeries(category: string, brand: string) {
  const rows = await prisma.series.findMany({
    where: { brand: { slug: brand, category: { slug: category } } },
    select: SERIES_SELECT,
  });
  const series = rows.flatMap((row) => {
    const models = posterModels(row);
    const onSale = models.filter((model) => model.onSale);
    if (onSale.length === 0) {
      return [];
    }
    const fromPrice = lowestInStock(models.flatMap((model) => model.prices));
    const withImage = models.find((model) => model.image);
    return [
      {
        years: models.map((model) => model.releaseYear),
        summary: {
          name: row.name,
          slug: row.slug,
          coverUrl: row.coverUrl,
          models: models.map((model) => model.name),
          fromPrice,
          soldOut: fromPrice === null,
          prices: stockPrices(models.flatMap((model) => model.prices)),
          // Tous ceux qui ont une fiche, même épuisés, sans offre alors (25/12, demande de Mehdi : la Boutique est aussi une vitrine).
          devices: onSale.map((model) => ({
            name: model.productName,
            slug: model.productSlug,
            maker: model.maker,
            image: model.image,
            ...(model.usage ? { usage: model.usage } : {}),
            // Les mêmes que sur l'affiche de la série : la Boutique présente chaque modèle avec elles (24/12).
            specs: model.deviceSpecs,
            offers: stockOffers(model),
            colors: deviceColors(model),
          })),
          // La lueur de secours : celle du premier modèle en vente (un modèle pas en vente n'en a pas).
          fallback: { image: withImage?.image ?? null, color: onSale[0].posterColor },
        },
      },
    ];
  });
  return sortSeries(series, ({ summary, years }) => ({ name: summary.name, years })).map(({ summary }) => summary);
}

// Les séries de toutes les marques d'une catégorie (12/11) : la Boutique change de marque sur
// place, sans nouvel appel. Marques dans l'ordre du back-office ; une marque sans série en vente
// n'apparaît pas (sa puce n'aurait rien à montrer).
export async function listSeriesByBrand(category: string) {
  const brands = await prisma.brand.findMany({
    where: { category: { slug: category } },
    orderBy: [{ position: "asc" }, { id: "asc" }],
    select: { name: true, slug: true, logoUrl: true },
  });
  const groups = await Promise.all(brands.map(async (brand) => ({ brand, series: await listSeries(category, brand.slug) })));
  return groups.filter((group) => group.series.length > 0);
}

// L'affiche d'une série. Une série inconnue, ou dont aucun modèle n'est en vente (elle
// n'apparaît pas non plus dans la liste), n'a pas d'affiche.
export async function getSeries(category: string, brand: string, serie: string) {
  const row = await prisma.series.findFirst({
    where: { slug: serie, brand: { slug: brand, category: { slug: category } } },
    select: SERIES_SELECT,
  });
  const models = row ? posterModels(row) : [];
  if (!row || !models.some((model) => model.onSale)) {
    throw new AppError(404, "Série introuvable");
  }
  return {
    name: row.name,
    slug: row.slug,
    category: row.brand.category,
    brand: { name: row.brand.name, slug: row.brand.slug },
    models: models.map(({ releaseYear: _year, prices: _prices, usage: _usage, maker: _maker, colorPhotos, productName: _name, deviceSpecs: _deviceSpecs, ...model }) => ({ ...model, ...officialPhotos({ colors: model.colors, colorPhotos }) })),
  };
}
