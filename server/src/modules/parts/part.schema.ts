import { z } from "zod";

// Les pièces de l'atelier (18/11, étape 1). Les bornes protègent le calcul du prix d'achat moyen : un prix
// de 10 000 000 DA au plus, 10 000 pièces par arrivage, donc aucun dépassement d'entier.
// Le nom est rangé avec des espaces simples : « Batterie  iPhone 13 » ou une espace insécable collée depuis un site
// fournisseur donneraient sinon une seconde pièce au même titre à l'écran (le HTML fusionne les espaces), que
// l'index unique de la base (qui ne retire que les espaces autour) ne verrait pas.
const name = z.string().trim().min(1).max(80).transform((text) => text.replace(/\s+/g, " "));
const price = z.number().int().min(0).max(10_000_000);
const stock = z.number().int().min(0).max(1_000_000);

// La catégorie d'une pièce (21/11) : un numéro ; son existence est vérifiée par la clé étrangère de la base.
const categoryId = z.number().int().positive();

// Le nom d'une catégorie (Batterie, Afficheur…), rangé comme celui d'une pièce.
export const partCategoryBodySchema = z.object({
  name: z.string().trim().min(1).max(40).transform((text) => text.replace(/\s+/g, " ")),
  // Le type d'appareil (16/12), à la création seulement : une catégorie ne change pas de type.
  device: z.enum(["phone", "laptop"]).optional(),
});

// Les appareils sur lesquels va la pièce (03/12) : leur existence est vérifiée à l'écriture.
const modelIds = z.array(z.number().int().positive()).max(60);

// La santé d'une batterie, en pourcentage ; `null` : sans objet.
const batteryHealth = z.number().int().min(0).max(100).nullable();

export const partBodySchema = z.object({
  name,
  categoryId,
  purchasePrice: price,
  salePrice: price,
  // Le stock de départ : s'il y en a, il s'écrit comme un arrivage au prix d'achat donné.
  stock: stock.optional(),
  modelIds: modelIds.optional(),
  salvaged: z.boolean().optional(),
  compatible: z.boolean().optional(),
  batteryHealth: batteryHealth.optional(),
});
export type PartBody = z.infer<typeof partBodySchema>;

// Le nom, la catégorie, les prix et les appareils : le stock ne change que par un arrivage ou une correction.
// Sans `modelIds`, les appareils restent ; une liste vide les retire tous.
export const partPatchSchema = z.object({
  name: name.optional(),
  categoryId: categoryId.optional(),
  purchasePrice: price.optional(),
  salePrice: price.optional(),
  modelIds: modelIds.optional(),
  salvaged: z.boolean().optional(),
  compatible: z.boolean().optional(),
  batteryHealth: batteryHealth.optional(),
});
export type PartPatch = z.infer<typeof partPatchSchema>;

export const arrivalBodySchema = z.object({
  quantity: z.number().int().min(1).max(10_000),
  // Un arrivage à 0 DA est permis : les pièces récupérées sur un appareil démonté n'ont rien coûté.
  unitCost: price,
});

// Le stock COMPTÉ par l'admin ; l'écart avec l'ancien stock est calculé par le serveur.
export const correctionBodySchema = z.object({
  stock,
  note: z.string().trim().max(200).optional(),
});

export const partSearchQuerySchema = z.object({ q: z.string().trim().max(60).default("") });
export type PartSearchQuery = z.infer<typeof partSearchQuerySchema>;
