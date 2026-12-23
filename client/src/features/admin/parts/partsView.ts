// Les règles de saisie de la page Pièces (18/11, atelier étape 1) : les mêmes bornes que l'API
// (server/src/modules/parts/part.schema.ts), dites en français avant l'envoi. Fonctions pures. Un champ vide
// est `NaN` : on ne l'envoie jamais comme 0.

const MAX_PRICE = 10_000_000;
const MAX_STOCK = 1_000_000;
const MAX_QUANTITY = 10_000;

const isInt = (value: number, min: number, max: number) => Number.isInteger(value) && value >= min && value <= max;

export type PartDraft = { name: string; purchasePrice: number; salePrice: number; stock: number };

export function partDraftProblem(draft: PartDraft): string | null {
  const name = draft.name.trim();
  if (name.length < 2) return "Le nom de la pièce : 2 caractères au minimum.";
  if (name.length > 80) return "Le nom de la pièce : 80 caractères au maximum.";
  if (!isInt(draft.purchasePrice, 0, MAX_PRICE)) return "Le prix d'achat : un nombre entier de dinars, de 0 à 10 000 000.";
  if (!isInt(draft.salePrice, 0, MAX_PRICE)) return "Le prix de vente : un nombre entier de dinars, de 0 à 10 000 000.";
  if (!isInt(draft.stock, 0, MAX_STOCK)) return "Le stock de départ : un nombre entier, de 0 à 1 000 000.";
  return null;
}

// En modification, le stock n'est pas un champ de la fenêtre : il ne doit pas empêcher d'enregistrer. On valide
// seulement le nom et les prix (le stock passe en « 0 », une valeur qui n'est jamais fautive).
export function partEditProblem(draft: { name: string; purchasePrice: number; salePrice: number }): string | null {
  return partDraftProblem({ ...draft, stock: 0 });
}

// Ce que « Modifier » envoie : SEULEMENT ce qui a changé. Le prix d'achat est une moyenne que chaque arrivage
// recalcule ; l'envoyer à chaque enregistrement écraserait un arrivage fait pendant que la fenêtre était ouverte,
// sans aucune trace dans le journal. `{}` : rien n'a changé. La catégorie (21/11) change une pièce de rayon.
export function partPatchBody(
  part: { name: string; purchasePrice: number; salePrice: number; categoryId?: number; modelIds?: number[]; salvaged?: boolean; compatible?: boolean; batteryHealth?: number | null },
  draft: { name: string; purchasePrice: number; salePrice: number; categoryId?: number; modelIds?: number[]; salvaged?: boolean; compatible?: boolean; batteryHealth?: number | null },
): { name?: string; purchasePrice?: number; salePrice?: number; categoryId?: number; modelIds?: number[]; salvaged?: boolean; compatible?: boolean; batteryHealth?: number | null } {
  const name = draft.name.trim();
  return {
    ...(draft.salvaged !== undefined && draft.salvaged !== (part.salvaged ?? false) ? { salvaged: draft.salvaged } : {}),
    ...(draft.compatible !== undefined && draft.compatible !== (part.compatible ?? false) ? { compatible: draft.compatible } : {}),
    ...(draft.batteryHealth !== undefined && draft.batteryHealth !== (part.batteryHealth ?? null) ? { batteryHealth: draft.batteryHealth } : {}),
    ...(name !== part.name ? { name } : {}),
    ...(draft.categoryId !== undefined && draft.categoryId !== part.categoryId ? { categoryId: draft.categoryId } : {}),
    ...(!Number.isNaN(draft.purchasePrice) && draft.purchasePrice !== part.purchasePrice ? { purchasePrice: draft.purchasePrice } : {}),
    ...(draft.salePrice !== part.salePrice ? { salePrice: draft.salePrice } : {}),
    ...(draft.modelIds !== undefined && !sameIds(draft.modelIds, part.modelIds ?? []) ? { modelIds: draft.modelIds } : {}),
  };
}

const sameIds = (a: number[], b: number[]) => a.length === b.length && a.every((id) => b.includes(id));

// Les catégories de pièces (21/11) : Batterie, Afficheur… Les bornes sont celles de l'API (part.schema.ts).
// Deux familles de pièces (16/12) : celles des smartphones (et tablettes, montres) et celles des ordinateurs portables,
// chacune avec ses catégories. `device` est absent tant que l'API en ligne n'est pas à jour : tout est alors « phone ».
export type PartDevice = "phone" | "laptop";
export const PART_DEVICES: { value: PartDevice; label: string }[] = [
  { value: "phone", label: "Smartphones" },
  { value: "laptop", label: "Ordinateurs portables" },
];

export type PartCategoryRow = { id: number; name: string; partsCount: number; device?: PartDevice };

export const deviceOfKind = (kind: string | undefined): PartDevice => (kind === "laptop" ? "laptop" : "phone");

export const categoriesOf = <T extends { device?: PartDevice }>(categories: T[], device: PartDevice): T[] =>
  categories.filter((category) => (category.device ?? "phone") === device);

export const brandsOf = <T extends { kind?: string }>(brands: T[], device: PartDevice): T[] => brands.filter((brand) => deviceOfKind(brand.kind) === device);

// Le type d'un appareil précis, ou rien s'il n'est pas dans le parcours (alors on ne filtre pas).
export function deviceOfModel(brands: PartDeviceBrand[], modelId: number | undefined): PartDevice | null {
  const brand = brands.find((one) => one.series.some((series) => series.models.some((model) => model.id === modelId)));
  return brand ? deviceOfKind(brand.kind) : null;
}

// Quand les deux familles sont mélangées, les catégories de portable se distinguent (« Batterie (PC) »).
export const namedByDevice = <T extends { name: string; device?: PartDevice }>(categories: T[]): T[] =>
  categories.map((category) => (category.device === "laptop" ? { ...category, name: `${category.name} (PC)` } : category));

// L'état complet, pour la liste : neuve ou récupérée, d'origine ou compatible.
export const partFullState = (part: { salvaged?: boolean; compatible?: boolean; batteryHealth?: number | null }): string =>
  [part.salvaged ? "Récupérée" : "Neuve", part.compatible ? "Compatible" : "D'origine", part.batteryHealth != null ? `Santé ${part.batteryHealth} %` : null]
    .filter(Boolean)
    .join(" · ");

export function categoryNameProblem(name: string): string | null {
  const length = name.trim().length;
  if (length < 1) return "Le nom de la catégorie : 1 caractère au minimum.";
  if (length > 40) return "Le nom de la catégorie : 40 caractères au maximum.";
  return null;
}

// L'état d'une pièce, sous son nom. Une pièce neuve d'origine sans santé n'a rien à dire.
export function partState(part: { salvaged?: boolean; compatible?: boolean; batteryHealth?: number | null }): string {
  return [part.salvaged ? "Récupérée" : null, part.compatible ? "Compatible" : null, part.batteryHealth != null ? `Santé ${part.batteryHealth} %` : null]
    .filter(Boolean)
    .join(" · ");
}

export const isBatteryCategory = (name: string | undefined) => (name ?? "").toLowerCase().includes("batterie");

// Créer une pièce commence par le choix de sa catégorie.
export function categoryChoiceProblem(categoryId: number | null): string | null {
  return categoryId === null ? "Choisissez la catégorie de la pièce." : null;
}

// La catégorie ouverte sur la page : celle qu'on a choisie si elle existe encore, sinon la première (la catégorie vient
// d'être supprimée, ou rien n'est choisi). Aucune catégorie : rien.
export function activeCategoryId(categories: { id: number }[], wanted: number | null): number | null {
  if (wanted !== null && categories.some((category) => category.id === wanted)) return wanted;
  return categories[0]?.id ?? null;
}

// Sans accents ni majuscules : « ecran » trouve « Écran iPhone 13 » (comme la recherche de l'API).
const normalize = (text: string) => text.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");

// Ce que montre la liste où l'on choisit une pièce : celles de la catégorie ouverte, et la recherche cherche DEDANS
// (15/12 : elle abandonnait la catégorie dès qu'on tapait). `null` : toutes les catégories.
export function visibleParts<T extends { name: string; categoryId: number }>(parts: T[], categoryId: number | null, search: string): T[] {
  const needle = normalize(search.trim());
  return parts.filter((part) => (categoryId === null || part.categoryId === categoryId) && normalize(part.name).includes(needle));
}

// Les pièces rangées par téléphone (03/12) : l'arbre marque, série, modèle donné par l'API.
export type PartDeviceBrand = {
  id: number;
  name: string;
  category: string;
  // Le type de sa catégorie (phone, laptop…) : absent d'une réponse gardée d'avant.
  kind?: string;
  series: { id: number; name: string; models: { id: number; name: string }[] }[];
};

export type ModelOption = { id: number; label: string; brandId: number; seriesId: number };

// Chaque modèle à plat, écrit « Marque Modèle » sans répéter la marque (« iPhone 13 », « Samsung Galaxy S24 »).
export function modelOptions(brands: PartDeviceBrand[]): ModelOption[] {
  return brands.flatMap((brand) =>
    brand.series.flatMap((series) =>
      series.models.map((model) => ({
        id: model.id,
        label: normalize(model.name).startsWith(normalize(brand.name)) ? model.name : `${brand.name} ${model.name}`,
        brandId: brand.id,
        seriesId: series.id,
      })),
    ),
  );
}

// Les propositions sous la recherche : chaque mot tapé doit être dans le libellé ; 12 au plus.
export function modelSuggestions(options: ModelOption[], search: string, chosen: number[]): ModelOption[] {
  const words = normalize(search).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return options.filter((option) => !chosen.includes(option.id) && words.every((word) => normalize(option.label).includes(word))).slice(0, 12);
}

export function arrivalProblem(draft: { quantity: number; unitCost: number }): string | null {
  if (!isInt(draft.quantity, 1, MAX_QUANTITY)) return "La quantité : un nombre entier, de 1 à 10 000.";
  // 0 DA est permis : les pièces récupérées sur un appareil démonté n'ont rien coûté.
  if (!isInt(draft.unitCost, 0, MAX_PRICE)) return "Le prix d'achat unitaire : un nombre entier de dinars, de 0 à 10 000 000.";
  return null;
}

// Le stock compté à la main : il doit différer du stock actuel, sinon il n'y a rien à corriger.
export function stockProblem(value: number, current: number): string | null {
  if (!isInt(value, 0, MAX_STOCK)) return "Le stock compté : un nombre entier, de 0 à 1 000 000.";
  if (value === current) return `Le stock est déjà de ${current}`;
  return null;
}

export type PartMovementKind = "arrival" | "correction" | "repair" | "repair_return" | "salvage" | "trade_in_use";

export const isOutOfStock =(part: { stock: number }): boolean => part.stock === 0;

export function movementLabel(movement: { kind: PartMovementKind; delta: number }): string {
  if (movement.kind === "arrival") return `Arrivage de ${movement.delta}`;
  const signed = `${movement.delta > 0 ? "+" : "−"}${Math.abs(movement.delta)}`;
  // Sorties et retours d'une réparation (étape 2) : la fiche est dans la note du mouvement (« R-1001 »).
  if (movement.kind === "repair") return `Réparation : ${signed}`;
  if (movement.kind === "repair_return") return `Retour de réparation : ${signed}`;
  // Étape 6 : les pièces d'une reprise démontée entrent au stock, et une pièce sert à remettre une reprise en état.
  if (movement.kind === "salvage") return `Pièces récupérées : ${signed}`;
  if (movement.kind === "trade_in_use") return `Remise en état d'une reprise : ${signed}`;
  return `Correction : ${signed}`;
}

// Le prix d'achat moyen après un arrivage, montré avant de valider. La MÊME formule que l'API
// (server/src/modules/parts/partMath.ts) : l'API reste la référence, ceci n'est qu'un aperçu. Rien (null)
// tant que la saisie est incomplète.
export function averageAfterArrival(
  part: { stock: number; purchasePrice: number },
  arrival: { quantity: number; unitCost: number },
): number | null {
  if (arrivalProblem(arrival) !== null) return null;
  if (part.stock === 0) return arrival.unitCost;
  return Math.round((part.stock * part.purchasePrice + arrival.quantity * arrival.unitCost) / (part.stock + arrival.quantity));
}

type Linked = { modelIds?: number[] };

export const partsOfModel = <T extends Linked>(parts: T[], modelId: number): T[] => parts.filter((part) => part.modelIds?.includes(modelId));

// Les pièces qu'aucun appareil du parcours ne mène à voir : sans lien, ou liées à des modèles sortis de leur série.
export const partsWithoutModel = <T extends Linked>(parts: T[], listed: number[]): T[] => parts.filter((part) => !part.modelIds?.some((id) => listed.includes(id)));

// Des pièces rangées par catégorie, dans l'ordre des catégories ; une catégorie sans pièce n'apparaît pas.
export function byCategory<T extends { categoryId: number }>(parts: T[], categories: { id: number; name: string }[]) {
  return categories
    .map(({ id, name }) => ({ id, name, parts: parts.filter((part) => part.categoryId === id) }))
    .filter((group) => group.parts.length > 0);
}

// L'étape du parcours dite par l'adresse (`?marque=3&serie=8&modele=21`) : un numéro inconnu, ou rangé ailleurs, ramène
// à l'étape précédente.
export function deviceStep(brands: PartDeviceBrand[], params: { get(key: string): string | null }) {
  const brand = brands.find((item) => item.id === Number(params.get("marque")));
  const series = brand?.series.find((item) => item.id === Number(params.get("serie")));
  const model = series?.models.find((item) => item.id === Number(params.get("modele")));
  return { brand, series, model };
}

// La liste « Disponibles » de la page Pièces (13/12) : de quoi trouver vite ce qui est en stock. Une pièce se trouve par son
// nom OU par l'appareil où elle va (« iphone 13 batterie » : chaque mot tapé doit être quelque part dans le nom ou les
// appareils). `stock` : seulement celles qu'on a, seulement les épuisées, ou toutes. Triée par nom.
export type StockFilter = "in" | "out" | "all";

export function listParts<T extends { name: string; categoryId: number; stock: number; modelIds?: number[] }>(
  parts: T[],
  { categoryId, stock, search, modelLabels }: { categoryId: number | null; stock: StockFilter; search: string; modelLabels: Map<number, string> },
): T[] {
  const words = normalize(search).split(/\s+/).filter(Boolean);
  return parts
    .filter((part) => (categoryId === null || part.categoryId === categoryId) && (stock === "all" || (stock === "out") === isOutOfStock(part)))
    .filter((part) => {
      if (words.length === 0) return true;
      const text = normalize([part.name, ...(part.modelIds ?? []).map((id) => modelLabels.get(id) ?? "")].join(" "));
      return words.every((word) => text.includes(word));
    })
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));
}

// Les appareils d'une pièce, en une ligne : « iPhone 13, iPhone 13 Pro et 2 autres ».
export function modelsLine(modelIds: number[] | undefined, modelLabels: Map<number, string>, shown = 2): string {
  const names = (modelIds ?? []).map((id) => modelLabels.get(id)).filter((name): name is string => Boolean(name));
  if (names.length === 0) return "";
  const rest = names.length - shown;
  return rest > 0 ? `${names.slice(0, shown).join(", ")} et ${rest} autre${rest > 1 ? "s" : ""}` : names.join(", ");
}
