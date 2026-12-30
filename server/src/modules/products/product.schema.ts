import { z } from "zod";
import { idParamsSchema } from "../../utils/idParams.js";
import { paginationQuery } from "../../utils/pagination.js";
import { diagramMarksSchema } from "./diagramMarks.js";

const slug = z.string().trim().regex(/^[a-z0-9-]{1,120}$/);

// La référence interne du magasin (« 51057 ») : lettres, chiffres et tirets, 20 au plus.
// Exportée pour l'import des annonces, qui doit refuser ce que le back-office refuserait.
export const REFERENCE_PATTERN = /^[A-Z0-9-]{1,20}$/i;
// L'IMEI d'un téléphone (15 chiffres) ou le numéro de série d'un PC (lettres et chiffres, 5 à 30) : le code que la douchette lit.
export const SERIAL_PATTERN = /^[A-Z0-9]{5,30}$/;

// ---------- Public ----------

export const productListQuerySchema = z.object({
  category: z.union([slug, z.array(slug).min(1).max(6)]).optional(),
  q: z.string().trim().min(1).max(100).optional(),
  // « affaire » est le mot du magasin ; « reconditionne » reste accepté (anciens liens).
  condition: z.enum(["neuf", "affaire", "reconditionne"]).optional(),
  model: slug.optional(),
  brand: slug.optional(),
  // « complete » : seulement les produits qui ont une affaire en stock dont la fiche dit la
  // note et la batterie (la vitrine de l'accueil ; une annonce importée n'en dit souvent rien).
  fiche: z.enum(["complete"]).optional(),
  // Les derniers arrivages de l'accueil (12/11) : seulement les appareils (`appareils=1`), et
  // seulement les articles (variantes) en stock (`enstock=1`).
  appareils: z.enum(["1"]).optional(),
  enstock: z.enum(["1"]).optional(),
  // Les produits du dernier réapprovisionné au plus ancien (30/12, les accessoires de l'accueil). Un critère à part, pas un tri de
  // plus : un serveur pas encore à jour ignore un critère inconnu, mais refuse un tri inconnu, et l'accueil ne se construit plus.
  reassort: z.enum(["1"]).optional(),
  // `sortie` : du modèle le plus récent au plus ancien (pages des marques de la Boutique).
  // `arrivages` : du dernier arrivage au plus ancien (nouvel exemplaire ou stock ajouté, 12/11).
  sort: z.enum(["nouveautes", "prix-croissant", "prix-decroissant", "sortie", "arrivages"]).default("nouveautes"),
  ...paginationQuery,
}).refine((query) => query.sort !== "sortie" || query.category, {
  // Ce tri lit tout le filtre en mémoire : limité à une catégorie, jamais au catalogue entier.
  message: "Le tri par sortie demande une catégorie",
  path: ["sort"],
});
export type ProductListQuery = z.infer<typeof productListQuerySchema>;

export const slugParamsSchema = z.object({ slug });

// ---------- Admin ----------

export const imageParamsSchema = idParamsSchema.extend({ imageId: z.coerce.number().int().positive() });

// Les médias d'une variante (26/11) : l'adresse d'un média, et la liste dans l'ordre voulu (8 photos et 1 vidéo au plus).
export const mediaParamsSchema = idParamsSchema.extend({ mediaId: z.coerce.number().int().positive() });
export const mediaOrderBodySchema = z.object({ ids: z.array(z.number().int().positive()).max(9) });
// La vidéo d'une variante (27/11) : le lien Instagram collé par le gérant. `instagramUrlOf` en vérifie la forme ensuite.
// 1000 caractères : un téléphone peut coller du texte avec le lien.
export const storyBodySchema = z.object({ url: z.string().min(1).max(1000) });

// Un arrivage de neuf (27/11) : la quantité reçue et son prix d'achat unitaire (0 DA permis : un lot offert). Le prix
// d'achat du stock actuel n'est demandé que s'il n'est pas connu (voir `addVariantArrival`).
const arrivalPrice = z.number({ error: "Un prix en dinars" }).int({ error: "Un prix en dinars, sans virgule" }).min(0).max(10_000_000);
export const arrivalBodySchema = z.object({
  quantity: z.number({ error: "La quantité reçue" }).int({ error: "Un nombre entier" }).min(1).max(10_000),
  unitCost: arrivalPrice,
  currentUnitCost: arrivalPrice.optional(),
});

export const adminProductListQuerySchema = z.object({
  q: z.string().trim().min(1).max(100).optional(),
  status: z.enum(["draft", "published"]).optional(),
  category: slug.optional(),
  sort: z.enum(["recent", "name-asc", "name-desc", "price-asc", "price-desc", "stocked-desc", "range"]).default("recent"),
  // Les produits d'une marque, ou d'un type d'accessoires (page d'un type du Catalogue).
  brand: z.coerce.number().int().positive().optional(),
  // Les produits des modèles d'une série (page « Produits », 20/12).
  series: z.coerce.number().int().positive().optional(),
  // La page « Stock » fusionnée (20/12) : neuf ou occasion, en stock ou en rupture, fiches à compléter.
  condition: z.enum(["new", "refurbished"]).optional(),
  stock: z.enum(["in", "out"]).optional(),
  incomplete: z.literal("1").optional(),
  // L'onglet Vitrine (20/12) : les fiches à qui il manque une photo, la description ou les caractéristiques, ou les complètes.
  showcase: z.enum(["incomplete", "complete"]).optional(),
  ...paginationQuery,
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type AdminProductListQuery = z.infer<typeof adminProductListQuerySchema>;

// La recherche de variantes du comptoir (16/11, lot 3, refaite le 17/11) : des mots (vide ou de 2 à
// 60 caractères : vide = tout parcourir), filtrable par catégorie et par état, 50 résultats par
// défaut et 200 au plus (la réponse dit aussi combien il y en a en tout).
export const variantSearchQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .max(60)
    .refine((text) => text === "" || text.length >= 2, { error: "Au moins 2 caractères" })
    .default(""),
  category: z.string().trim().min(1).max(60).optional(),
  // Le type (la marque de la catégorie, comme « Coques » dans Accessoires), 10/12.
  type: z.string().trim().min(1).max(60).optional(),
  condition: z.enum(["new", "refurbished"]).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});
export type VariantSearchQuery = z.infer<typeof variantSearchQuerySchema>;

// { "Stockage": "256 Go", "Couleur": "Titane naturel" }
// `maxLines` : 10 pour des options (le client choisit entre peu de choses) ; les caracteristiques d'un produit vont jusqu'a
// SPEC_LINES_MAX (29/11, demande de Mehdi : la fiche d'un PC a le detail du processeur, des ports, du clavier...).
export const SPEC_LINES_MAX = 24;
// Assez pour l'usage d'un PC qui les cumule tous, chacun avec sa gamme.
const SPEC_VALUE_MAX = 500;

export const labelRecord = (valueMax: number, maxLines = 10) =>
  z
    .record(z.string().trim().min(1).max(40), z.string().trim().min(1).max(valueMax))
    .refine((record) => Object.keys(record).length <= maxLines, { error: `${maxLines} lignes au maximum` });

// Une des trois familles de la fiche d'état : des étiquettes copiées depuis `choices`.
const labelList = z.array(z.string().trim().min(1).max(80)).max(15).default([]);

// Un texte facultatif du formulaire : un champ vide est rangé comme « rien » (null).
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((text) => text || null)
    .nullable()
    .default(null);

// Les champs de la fiche d'état d'une affaire : ceux de la variante d'un appareil reconditionné et ceux
// d'une reprise (lot 5, `tradeInSheetSchema`), qui deviendra cette variante. Une seule définition.
export const sheetFields = {
  grade: z.number().int().min(1).max(10).nullable().default(null),
  batteryHealth: z.number().int().min(0).max(100).nullable().default(null),
  // Le haut de la fourchette d'un lot (« 86 à 94 % ») ; null = batterie exacte.
  batteryHealthMax: z.number().int().min(1).max(100).nullable().default(null),
  replacedParts: labelList,
  // Les pièces changées qui ne sont pas d'origine.
  compatibleParts: labelList,
  defects: labelList,
  // Les points posés à la main sur le dessin, pour les valeurs qui ne sont pas dans les listes (27/11).
  diagramMarks: diagramMarksSchema,
  limitations: labelList,
  // Avec ou sans sa boîte d'origine : obligatoire pour une affaire (voir checkRefurbishedSheet).
  // « Non précisée » (null) n'existe que pour les annonces importées : le gérant choisit.
  withBox: z.boolean().nullable().default(null),
  // Les détails du gérant ; des détails vides sont rangés comme « pas de détails ».
  details: optionalText(200),
  // La gamme de cette configuration d'un PC dans chacun de ses usages.
  usage: optionalText(SPEC_VALUE_MAX),
  // Ce que cette version d'un PC fait tourner, quand elle diffère du texte de sa gamme.
  runs: optionalText(800),
  // La garantie en mois : obligatoire pour un appareil (règle du service, qui connaît la catégorie).
  warrantyMonths: z.number().int().min(1).max(36).nullable().default(null),
  // Le pays d'origine, une valeur de la liste « Pays d'origine ».
  origin: optionalText(40),
};

// Les règles d'une affaire : la boîte est dite, et une pièce compatible est une pièce changée.
// La note et la batterie sont facultatives : les annonces de PC n'en donnent presque jamais, et la
// boutique dit alors « non précisée » plutôt que d'inventer.
export function checkRefurbishedSheet(
  sheet: { withBox: boolean | null; compatibleParts: string[]; replacedParts: string[] },
  ctx: z.RefinementCtx,
) {
  if (sheet.withBox === null) {
    ctx.addIssue({ code: "custom", path: ["withBox"], message: "Dites si l'occasion a sa boîte d'origine" });
  }
  checkParts(sheet, ctx);
}

// La fiche produit ne passe que par ici : la boîte y dépend de ce que la base sait déjà (checkBoxes, productAdmin.service).
function checkParts(sheet: { compatibleParts: string[]; replacedParts: string[] }, ctx: z.RefinementCtx) {
  if (sheet.compatibleParts.some((part) => !sheet.replacedParts.includes(part))) {
    ctx.addIssue({
      code: "custom",
      path: ["compatibleParts"],
      message: "Une pièce compatible doit être une pièce changée",
    });
  }
}

export const variantSchema = z
  .object({
    id: z.number().int().positive().optional(),
    options: labelRecord(60).default({}),
    price: z.number().int().min(0).max(10_000_000),
    // Le prix d'achat du magasin (14/11), facultatif, jamais montré sur le site.
    purchasePrice: z.number().int().min(0).max(10_000_000).nullable().default(null),
    stock: z.number().int().min(0).max(10_000),
    // Le stock que la fiche a lu à son ouverture (13/12) : s'il a changé depuis (vente, arrivage), l'enregistrement est
    // refusé au lieu d'écraser le stock. Absent à la création et dans les imports.
    loadedStock: z.number().int().min(0).max(10_000).optional(),
    // La répartition d'un lot venu de plusieurs pays (28/12) : ses quantités font le stock. Vide ou un seul pays : rien à répartir.
    origins: z.array(z.object({ origin: z.string().trim().min(1).max(40), quantity: z.number().int().min(1).max(10_000) })).max(20).default([]),
    // Les appareils retirés du stock (cassé, repris pour soi…) : le stock baisse d'autant.
    removedReferences: z.array(z.string().trim().max(40)).max(10_000).default([]),
    // Brouillon ou publiée (23/11) : sans statut, une variante est publiée (anciens envois, imports).
    status: z.enum(["draft", "published"]).default("published"),
    condition: z.enum(["new", "refurbished"]).default("new"),
    ...sheetFields,
    // « Fourni avec » : neuf scellé comme occasion.
    included: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
    // « Bonne affaire » (27/12).
    featured: z.boolean().default(false),
    // Le code de la variante (« SMART0893 », « 51057 »), unique dans tout le catalogue : celui de l'étiquette, de la douchette
    // et du lien d'une story. Laissé vide, le serveur donne le numéro suivant de la famille (SMART0157…).
    reference: optionalText(20)
      .refine((reference) => reference === null || REFERENCE_PATTERN.test(reference), {
        error: "Lettres, chiffres et tirets",
      })
      .transform((reference) => reference?.toUpperCase() ?? null),
    // L'IMEI ou le numéro de série (11/12) : majuscules, sans espace ni tiret, comme la douchette le lit.
    serialNumber: optionalText(40)
      .transform((serial) => serial?.toUpperCase().replace(/[\s-]/g, "") || null)
      .refine((serial) => serial === null || SERIAL_PATTERN.test(serial), { error: "Lettres et chiffres (5 à 30)" }),
    gifts: z
      .array(
        z.object({
          giftVariantId: z.number().int().positive(),
          quantity: z.number().int().min(1).max(5).default(1),
        }),
      )
      .max(5)
      .default([]),
    // Les téléphones sur lesquels va la variante d'un accessoire (une taille de verre, 12/11).
    compatibleModelIds: z.array(z.number().int().positive()).max(60).default([]),
  })
  .superRefine((variant, ctx) => {
    if (variant.origins.length > 0) {
      if (new Set(variant.origins.map((part) => part.origin)).size < variant.origins.length) {
        ctx.addIssue({ code: "custom", path: ["origins"], message: "Un pays ne s'écrit qu'une fois" });
      }
      if (variant.origins.reduce((sum, part) => sum + part.quantity, 0) !== variant.stock) {
        ctx.addIssue({ code: "custom", path: ["origins"], message: "Les quantités par pays doivent faire le stock" });
      }
    }
    if (variant.condition === "refurbished" && variant.batteryHealthMax !== null && !(variant.batteryHealth !== null && variant.batteryHealthMax > variant.batteryHealth)) {
      ctx.addIssue({ code: "custom", path: ["batteryHealthMax"], message: "La batterie va du plus petit au plus grand" });
    }
    // Un neuf scellé n'a rien à décrire ; ses articles offerts restent permis.
    if (variant.condition !== "refurbished") {
      if (variant.details) {
        ctx.addIssue({ code: "custom", path: ["details"], message: "Un neuf scellé n'a pas de détails" });
      }
      // Un neuf en stock multiple n'a pas un numéro mais autant que d'exemplaires : seules les occasions en portent un.
      if (variant.serialNumber) {
        ctx.addIssue({ code: "custom", path: ["serialNumber"], message: "Seule une occasion a un IMEI ou un numéro de série" });
      }
      return;
    }
    checkParts(variant, ctx);
  });

const productBody = (minVariants: number) => z
  .object({
    name: z.string().trim().min(2).max(120),
    // Facultative depuis le 20/12 : un produit se crée depuis le Stock (modèle et variantes), la Vitrine le présente ensuite.
    description: z.string().trim().max(5000).default(""),
    categoryId: z.number().int().positive(),
    deviceModelId: z.number().int().positive().nullable().default(null),
    brandId: z.number().int().positive().nullable().default(null),
    // Un accessoire : sa marque dans son type (la marque du produit, `brandId`, est le type).
    makerId: z.number().int().positive().nullable().default(null),
    // Un verre incassable va sur tous les téléphones du catalogue (une taille chacun) : 150 au plus.
    compatibleModelIds: z.array(z.number().int().positive()).max(150).default([]),
    specs: labelRecord(SPEC_VALUE_MAX, SPEC_LINES_MAX).default({}),
    // Le produit est toujours visible depuis le 23/11 : le brouillon se règle sur chaque variante. Le champ reste
    // accepté pour un ancien front pas encore déployé.
    status: z.enum(["draft", "published"]).default("published"),
    // La coque MagSafe iPhone a 81 variantes (27 modèles × 3 couleurs, refonte du 12/11).
    variants: z.array(variantSchema).min(minVariants, { error: "Au moins une variante" }).max(120),
  })
  .superRefine((product, ctx) => {
    const references = product.variants.flatMap((variant) => (variant.reference ? [variant.reference] : []));
    if (new Set(references).size !== references.length) {
      ctx.addIssue({ code: "custom", path: ["variants"], message: "Deux variantes ont la même référence" });
    }
    const serials = product.variants.flatMap((variant) => (variant.serialNumber ? [variant.serialNumber] : []));
    if (new Set(serials).size !== serials.length) {
      ctx.addIssue({ code: "custom", path: ["variants"], message: "Deux variantes ont le même IMEI ou numéro de série" });
    }
  });
export const productBodySchema = productBody(1);
// Une fiche peut n'avoir aucune variante (28/12) : ses textes et ses caractéristiques doivent quand même s'enregistrer.
export const productUpdateSchema = productBody(0);
export type ProductBody = z.infer<typeof productBodySchema>;
