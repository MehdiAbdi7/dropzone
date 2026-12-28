import { DEVICE_KINDS } from "@/config/catalog";
import type { OriginSplit } from "./originSplit";
import { defaultWarrantyMonths } from "@/config/warranty";
import type { Condition, DiagramMarks, DiagramPoint, Options, ProductKind, ProductStatus } from "@/types/api";
import type { AdminProduct, ProductBody } from "@/features/admin/api/productsApi";

// L'état du formulaire produit. Les nombres restent en texte tant qu'on tape
// (un champ vide n'est pas 0) et sont convertis à l'envoi.
export type VariantDraft = {
  key: string; // identifiant local pour la liste React (une nouvelle variante n'a pas encore d'id)
  id?: number;
  // Brouillon ou publiée (23/11) : une variante en brouillon n'est vendue nulle part.
  status: ProductStatus;
  reference: string;
  condition: Condition;
  options: Options;
  price: string;
  // Le prix d'achat (14/11) : vide = inconnu.
  purchasePrice: string;
  stock: string;
  // Le stock lu à l'ouverture de la fiche (13/12), que l'API compare au sien. Absent d'une variante pas encore créée.
  loadedStock?: number;
  grade: string;
  batteryHealth: string;
  // Le haut de la fourchette d'un lot (« 86 à 94 % ») ; vide = batterie exacte.
  batteryHealthMax: string;
  // « Bonne affaire » : en tête des derniers arrivages, avec son bandeau.
  featured: boolean;
  // Les références des appareils encore en stock (un par référence), et celles qu'on retire à l'enregistrement.
  references: string[];
  removedReferences: string[];
  // « Fourni avec » : chargeur, câble…
  included: string[];
  replacedParts: string[];
  // Pour chaque pièce changée, le choix du gérant. Une pièce absente n'a pas encore
  // été choisie : pas de valeur par défaut, « d'origine » par erreur serait une fausse
  // promesse au client.
  partOrigins: Record<string, PartOrigin>;
  defects: string[];
  // Les points posés à la main sur le dessin (27/11), pour les pièces et les défauts qui ne sont pas dans les listes.
  diagramMarks: DiagramMarks;
  limitations: string[];
  // Une affaire : avec (true) ou sans (false) sa boîte d'origine, et les détails pour le
  // client. null : une affaire importée dont l'annonce ne parlait pas de la boîte ; le
  // gérant doit choisir avant d'enregistrer (missingBox).
  withBox: boolean | null;
  details: string;
  usage?: string;
  runs?: string;
  // La garantie en mois (texte tant qu'on tape), l'origine (liste « Pays d'origine ») et
  // la référence du magasin (« 51057 ») ; vides = rien.
  warrantyMonths: string;
  origin: string;
  // Un lot venu de plusieurs pays (28/12) : la quantité de chacun (`origin` est alors vide), et le pays de chaque référence.
  origins: OriginSplit;
  unitOrigins: Record<string, string>;
  // L'IMEI ou le numéro de série (11/12), d'une occasion seulement ; vide = rien.
  serialNumber: string;
  // Les articles offerts, sur un neuf scellé comme sur une affaire.
  gifts: { giftVariantId: number; quantity: number }[];
  // Les téléphones sur lesquels va la variante d'un accessoire (une taille de verre, 12/11).
  compatibleModelIds: number[];
};

export type PartOrigin = "origine" | "compatible";

export type ProductDraft = {
  name: string;
  description: string;
  categoryId: number | null;
  deviceModelId: number | null;
  brandId: number | null;
  // Un accessoire : sa marque dans son type (Anker dans Chargeurs), choisie après le type.
  makerId: number | null;
  compatibleModelIds: number[];
  specs: { key: string; value: string }[];
  status: ProductStatus;
  variants: VariantDraft[];
};

let counter = 0;
const newKey = () => `v${Date.now()}-${counter++}`;

// La garantie proposée en texte (« 6 »), vide sans sorte connue ou pour un accessoire.
const defaultWarrantyText = (kind: ProductKind | undefined, condition: Condition) => {
  const months = kind ? defaultWarrantyMonths(kind, condition) : null;
  return months === null ? "" : String(months);
};

// Une variante vide ; avec la sorte du produit, la garantie de DropZone est déjà remplie.
export function emptyVariant(condition: Condition = "new", kind?: ProductKind): VariantDraft {
  return {
    key: newKey(),
    // Une nouvelle variante est publiée ; le gérant peut la mettre en brouillon dans sa fenêtre.
    status: "published",
    reference: "",
    condition,
    options: {},
    price: "",
    purchasePrice: "",
    stock: condition === "refurbished" ? "1" : "",
    grade: "",
    batteryHealth: "",
    batteryHealthMax: "",
    featured: false,
    references: [],
    removedReferences: [],
    included: [],
    replacedParts: [],
    partOrigins: {},
    defects: [],
    diagramMarks: noMarks(),
    limitations: [],
    withBox: false,
    details: "",
    warrantyMonths: defaultWarrantyText(kind, condition),
    origin: "",
    origins: [],
    unitOrigins: {},
    serialNumber: "",
    gifts: [],
    compatibleModelIds: [],
  };
}

// Neuf scellé ↔ Affaire : le stock est saisi par le gérant, et la garantie suit le nouvel
// état seulement si elle était encore celle proposée (une durée tapée à la main reste).
export function withCondition(variant: VariantDraft, kind: ProductKind, condition: Condition): VariantDraft {
  const wasDefault = variant.warrantyMonths === defaultWarrantyText(kind, variant.condition);
  return {
    ...variant,
    condition,
    stock: condition === "refurbished" && !variant.stock ? "1" : variant.stock,
    warrantyMonths: wasDefault ? defaultWarrantyText(kind, condition) : variant.warrantyMonths,
  };
}

// Les variantes sans garantie reçoivent celle de DropZone pour cette sorte : au choix de
// la catégorie, et quand la sorte d'une fiche préremplie (« Créer la fiche ») devient connue.
export function fillMissingWarranties(draft: ProductDraft, kind: ProductKind): ProductDraft {
  return {
    ...draft,
    variants: draft.variants.map((variant) =>
      variant.warrantyMonths ? variant : { ...variant, warrantyMonths: defaultWarrantyText(kind, variant.condition) },
    ),
  };
}

// Une affaire dont la boîte n'est pas choisie (annonce importée) : l'envoi est refusé.
export function missingBox(variant: VariantDraft): boolean {
  return variant.condition === "refurbished" && variant.withBox === null;
}

// Les références à compléter avant d'envoyer. `saved` : les variantes déjà enregistrées (vide à la création). Une occasion
// importée dont on ne s'occupe pas peut rester « non précisée » ; seule la fenêtre ouverte (`openKey`) et les variantes
// nouvelles doivent choisir : les exiger toutes empêchait d'en corriger une seule (15/12).
export function boxesToChoose(variants: VariantDraft[], saved: VariantDraft[], openKey: string | null): string[] {
  return variants
    .filter((variant) => missingBox(variant) && (variant.key === openKey || !saved.some((one) => one.key === variant.key)))
    .map((variant) => variant.reference);
}

// La règle de l'API pour la garantie : 1 à 36 mois. Vérifiée avant l'envoi, pour que le
// gérant voie tout de suite quelle variante corriger. Un champ vide passe ici : un
// accessoire n'annonce pas forcément de garantie (l'API exige celle d'un appareil).
export const WARRANTY_MAX = 36;

export function invalidWarranty(variant: VariantDraft): boolean {
  if (variant.warrantyMonths.trim() === "") {
    return false;
  }
  const months = Number(variant.warrantyMonths);
  return !Number.isInteger(months) || months < 1 || months > WARRANTY_MAX;
}

// Les pièces changées d'une affaire dont le gérant n'a pas dit si elles sont d'origine
// ou compatibles : le formulaire refuse l'envoi tant qu'il en reste.
export function missingPartOrigins(variant: VariantDraft): string[] {
  if (variant.condition !== "refurbished") {
    return [];
  }
  return variant.replacedParts.filter((part) => !variant.partOrigins[part]);
}

// Les pièces changées cochées dans le formulaire ; une pièce décochée perd son choix,
// pour qu'elle ne revienne pas « compatible » si on la recoche plus tard.
export function withReplacedParts(variant: VariantDraft, replacedParts: string[]): VariantDraft {
  const partOrigins = Object.fromEntries(
    Object.entries(variant.partOrigins).filter(([part]) => replacedParts.includes(part)),
  );
  return keepMarks({ ...variant, replacedParts, partOrigins });
}

// Les défauts cochés dans le formulaire ; un défaut décoché perd son point, comme une pièce décochée perd son choix.
export function withDefects(variant: VariantDraft, defects: string[]): VariantDraft {
  return keepMarks({ ...variant, defects });
}

// Les points d'une variante de l'API → ceux du formulaire. La base range `{}` quand aucun point n'est posé (valeur par défaut) :
// sans `parts` ni `defects`, `keepMarks` plantait à l'envoi et « Enregistrer » ne faisait rien, sans un message (29/11).
function marksFromApi(marks: Partial<DiagramMarks> | null | undefined): DiagramMarks {
  return { parts: marks?.parts ?? {}, defects: marks?.defects ?? {} };
}

// Aucun point posé à la main (un objet neuf à chaque appel : le brouillon ne partage jamais le même objet).
export function noMarks(): DiagramMarks {
  return { parts: {}, defects: {} };
}

// Ne garde que les points des valeurs encore sur la fiche : retirer une pièce ou un défaut retire son point, pour qu'il ne
// revienne pas à une mauvaise place si on recoche la valeur plus tard.
function keepMarks(variant: VariantDraft): VariantDraft {
  const only = (group: Record<string, DiagramPoint>, labels: string[]) =>
    Object.fromEntries(Object.entries(group).filter(([label]) => labels.includes(label)));
  return {
    ...variant,
    diagramMarks: {
      parts: only(variant.diagramMarks.parts, variant.replacedParts),
      defects: only(variant.diagramMarks.defects, variant.defects),
    },
  };
}

// Pose (ou déplace) le point d'une valeur sur le dessin : `parts` pour une pièce remplacée, `defects` pour un défaut.
export function withMark(
  variant: VariantDraft,
  group: keyof DiagramMarks,
  label: string,
  point: DiagramPoint,
): VariantDraft {
  return { ...variant, diagramMarks: { ...variant.diagramMarks, [group]: { ...variant.diagramMarks[group], [label]: point } } };
}

// Un nouveau produit, vide ou prérempli depuis le Catalogue : « Créer la fiche » d'un modèle,
// ou « Nouvel accessoire » d'un type (catégorie et type, sans modèle, 06/11).
export function emptyDraft(prefill?: {
  categoryId: number;
  brandId: number;
  deviceModelId?: number | null;
  // « Nouvel accessoire » depuis la page d'une marque : le type et la marque sont déjà choisis.
  makerId?: number | null;
  name?: string;
}): ProductDraft {
  return {
    name: prefill?.name ?? "",
    description: "",
    categoryId: prefill?.categoryId ?? null,
    deviceModelId: prefill?.deviceModelId ?? null,
    brandId: prefill?.brandId ?? null,
    makerId: prefill?.makerId ?? null,
    compatibleModelIds: [],
    specs: [],
    // Le produit est toujours visible (23/11) : le brouillon se règle sur chaque variante.
    status: "published",
    variants: [emptyVariant()],
  };
}

// Un produit de l'API → l'état du formulaire (modification).
export function draftFromProduct(product: AdminProduct): ProductDraft {
  return {
    name: product.name,
    description: product.description,
    categoryId: product.categoryId,
    deviceModelId: product.deviceModelId,
    brandId: product.brandId,
    makerId: product.makerId ?? null,
    compatibleModelIds: product.compatibleModels.map((model) => model.id),
    specs: Object.entries(product.specs).map(([key, value]) => ({ key, value })),
    status: product.status,
    variants: product.variants.map((variant) => ({
      key: newKey(),
      id: variant.id,
      status: variant.status ?? "published",
      reference: variant.reference,
      condition: variant.condition,
      options: variant.options,
      price: String(variant.price),
      // `== null` : un compte sans coûts reçoit la fiche sans cette clé.
      purchasePrice: variant.purchasePrice == null ? "" : String(variant.purchasePrice),
      stock: String(variant.stock),
      loadedStock: variant.stock,
      grade: variant.grade === null ? "" : String(variant.grade),
      batteryHealth: variant.batteryHealth === null ? "" : String(variant.batteryHealth),
      batteryHealthMax: variant.batteryHealthMax == null ? "" : String(variant.batteryHealthMax),
      featured: variant.featured ?? false,
      references: variant.units?.map((unit) => unit.reference) ?? [],
      removedReferences: [],
      included: variant.included ?? [],
      replacedParts: variant.replacedParts,
      // Une pièce enregistrée a déjà été choisie : compatible si elle est dans la liste,
      // sinon d'origine.
      partOrigins: Object.fromEntries(
        variant.replacedParts.map((part) => [part, variant.compatibleParts.includes(part) ? "compatible" : "origine"]),
      ),
      defects: variant.defects,
      diagramMarks: marksFromApi(variant.diagramMarks),
      limitations: variant.limitations,
      // Une affaire importée sans boîte connue garde null (« à corriger ») ; un neuf
      // scellé n'a pas de boîte à dire, la case reste simplement décochée.
      withBox: variant.condition === "refurbished" ? variant.withBox : false,
      details: variant.details ?? "",
      usage: variant.usage ?? "",
      runs: variant.runs ?? "",
      warrantyMonths: variant.warrantyMonths == null ? "" : String(variant.warrantyMonths),
      ...originFields(variant),
      serialNumber: variant.serialNumber ?? "",
      gifts: variant.gifts,
      compatibleModelIds: variant.compatibleModelIds ?? [],
    })),
  };
}

// L'origine d'une fiche enregistrée : celle de la variante, ou, pour un lot mélangé, ce que portent ses appareils en stock.
function originFields(variant: { origin: string | null; units?: { reference: string; origin?: string | null }[] }) {
  const unitOrigins = Object.fromEntries((variant.units ?? []).flatMap((unit) => (!variant.origin && unit.origin ? [[unit.reference, unit.origin]] : [])));
  const counts = new Map<string, number>();
  for (const origin of Object.values(unitOrigins)) counts.set(origin, (counts.get(origin) ?? 0) + 1);
  const origins = [...counts].map(([origin, quantity]) => ({ origin, quantity }));
  return { origin: variant.origin ?? (origins.length === 1 ? origins[0].origin : ""), origins, unitOrigins };
}

const toNumber = (value: string) => (value.trim() === "" ? Number.NaN : Number(value));
const toNullable = (value: string) => (value.trim() === "" ? null : Number(value));

// Les prix d'achat arrivent après le code (13/12) : les champs vides d'une fiche ouverte les reprennent, le reste de la
// saisie ne bouge pas.
export function withKnownCosts(draft: ProductDraft, fresh: ProductDraft): ProductDraft {
  const known = new Map(fresh.variants.flatMap((variant) => (variant.id && variant.purchasePrice ? [[variant.id, variant.purchasePrice] as const] : [])));
  return {
    ...draft,
    variants: draft.variants.map((variant) =>
      variant.purchasePrice === "" && variant.id && known.has(variant.id) ? { ...variant, purchasePrice: known.get(variant.id)! } : variant,
    ),
  };
}

// Après un enregistrement réussi, le stock envoyé est celui de l'API : sans cela, le prochain « Enregistrer » serait refusé.
export function asSaved(draft: ProductDraft): ProductDraft {
  return { ...draft, variants: draft.variants.map((variant) => ({ ...variant, loadedStock: Number(variant.stock) })) };
}

// L'état du formulaire → le corps envoyé à l'API. Le serveur revérifie tout.
export function bodyFromDraft(draft: ProductDraft): ProductBody {
  return {
    name: draft.name,
    description: draft.description,
    categoryId: draft.categoryId ?? 0,
    deviceModelId: draft.deviceModelId,
    brandId: draft.brandId,
    makerId: draft.makerId,
    compatibleModelIds: draft.compatibleModelIds,
    specs: Object.fromEntries(
      draft.specs.filter((row) => row.key.trim() && row.value.trim()).map((row) => [row.key.trim(), row.value.trim()]),
    ),
    // Le produit part toujours publié (23/11) : sans variante publiée, la boutique le montre « indisponible ».
    status: "published",
    variants: draft.variants.map(variantBody),
  };
}

// Une variante du brouillon, prête pour l'API : le formulaire produit et l'ajout d'un
// exemplaire depuis la page d'une couleur (étape Couleur) l'envoient de la même façon.
export function variantBody(variant: VariantDraft): ProductBody["variants"][number] {
  const deal = variant.condition === "refurbished";
  return {
    id: variant.id,
    reference: variant.reference,
    status: variant.status,
    condition: variant.condition,
    // Une option non choisie n'est pas envoyée.
    options: Object.fromEntries(Object.entries(variant.options).filter(([, value]) => value)),
    price: toNumber(variant.price),
    purchasePrice: toNullable(variant.purchasePrice),
    stock: toNumber(variant.stock),
    loadedStock: variant.loadedStock,
    grade: toNullable(variant.grade),
    batteryHealth: toNullable(variant.batteryHealth),
    batteryHealthMax: toNullable(variant.batteryHealthMax),
    featured: variant.featured,
    removedReferences: variant.removedReferences,
    replacedParts: variant.replacedParts,
    defects: variant.defects,
    // Les points ne partent que pour les valeurs encore cochées (l'API fait le même tri).
    diagramMarks: deal ? keepMarks(variant).diagramMarks : noMarks(),
    limitations: variant.limitations,
    // Un neuf scellé n'a ni boîte à dire, ni pièce, ni détails : l'API les refuserait.
    included: variant.included,
    compatibleParts: deal ? variant.replacedParts.filter((part) => variant.partOrigins[part] === "compatible") : [],
    withBox: deal ? variant.withBox : null,
    // Un champ vide part tel quel : l'API le range comme « pas de détails » (null).
    details: deal ? variant.details : "",
    usage: variant.usage ?? "",
    runs: variant.runs ?? "",
    warrantyMonths: toNullable(variant.warrantyMonths),
    // Vides, l'origine et la référence partent telles quelles : l'API les range en null. Un lot de plusieurs pays part avec
    // sa répartition, sans origine à lui.
    origins: variant.origins.length > 1 ? variant.origins : [],
    origin: variant.origins.length > 1 ? "" : (variant.origins[0]?.origin ?? variant.origin),
    // Un neuf scellé n'a pas de numéro : l'API le refuserait.
    serialNumber: deal ? variant.serialNumber : "",
    gifts: variant.gifts,
    compatibleModelIds: variant.compatibleModelIds,
  };
}

// Un exemplaire ajouté depuis la page d'une couleur : la couleur est posée, la garantie
// de DropZone pour cet état aussi.
export function unitDraft(kind: ProductKind, condition: Condition, color: string): VariantDraft {
  return { ...emptyVariant(condition, kind), options: { Couleur: color } };
}

export const isDeviceKind = (kind: ProductKind | undefined) => kind !== undefined && DEVICE_KINDS.includes(kind);
