import { OPTION_ORDER_BY_KIND } from "@/config/catalog";
import type { Options } from "@/types/api";
import type { ProductDraft } from "../products/productDraft";

// Ce qui change d'un accessoire à l'autre : les choix proposés au départ selon ce qu'on vend, et ce que l'API
// refuserait, dit au gérant avant l'envoi.

export type TemplateId = "case" | "glass" | "charger" | "cable" | "pack" | "other";

export const TEMPLATES: Record<TemplateId, { label: string; axes: string[] }> = {
  case: { label: "Coque", axes: ["Modèle", "Couleur"] },
  glass: { label: "Verre", axes: ["Taille de l'écran"] },
  charger: { label: "Bloc chargeur", axes: ["Puissance"] },
  cable: { label: "Câble", axes: ["Longueur"] },
  pack: { label: "Pack", axes: ["Puissance", "Câble"] },
  other: { label: "Autre", axes: [] },
};

// Les mots cherchés dans un nom, du plus précis au plus large : un « Pack chargeur » est un pack.
const KEYWORDS: [RegExp, TemplateId][] = [
  [/\bpacks?\b/, "pack"],
  [/\bcables?\b/, "cable"],
  [/\bcoques?\b/, "case"],
  [/\b(verres?|incassables?)\b/, "glass"],
  [/\bchargeurs?\b/, "charger"],
];

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

const matching = (text: string) => KEYWORDS.find(([word]) => word.test(plain(text)))?.[1];

// Le nom du produit passe avant celui du type : le type « Chargeurs » vend aussi des câbles et des packs.
export function templateFor(typeName: string, productName: string): TemplateId {
  return matching(productName) ?? matching(typeName) ?? "other";
}

// « iPhone 16, Noir » : le nom d'une version, ses choix dans l'ordre de la boutique.
export function versionLabel(options: Options): string {
  const order = OPTION_ORDER_BY_KIND.accessory;
  const rank = (key: string) => (order.includes(key) ? order.indexOf(key) : order.length);
  const values = Object.keys(options)
    .sort((a, b) => rank(a) - rank(b))
    .map((key) => options[key]);
  return values.join(", ") || "Version unique";
}

export const MAX_VERSIONS = 120;

const versions = (count: number) => `${count} version${count > 1 ? "s" : ""}`;

// Ce qui manque ou serait refusé, en mots à mettre après « Il manque ». Une référence vide est remplie à l'envoi.
export function accessoryProblems(draft: ProductDraft): string[] {
  const problems: string[] = [];
  if (draft.name.trim().length < 2) problems.push("le nom");
  if (!draft.description.trim()) problems.push("la description");
  const noPrice = draft.variants.filter((v) => v.price.trim() === "").length;
  if (noPrice) problems.push(`le prix de ${versions(noPrice)}`);
  const noStock = draft.variants.filter((v) => v.stock.trim() === "").length;
  if (noStock) problems.push(`le stock de ${versions(noStock)}`);
  const references = draft.variants.map((v) => v.reference.trim().toUpperCase()).filter(Boolean);
  if (new Set(references).size !== references.length) problems.push("une référence en double");
  if (references.some((reference) => !/^[A-Z0-9-]{3,40}$/.test(reference))) {
    problems.push("une référence à corriger (3 à 40 lettres, chiffres ou tirets)");
  }
  if (draft.variants.length > MAX_VERSIONS) {
    problems.push(`${draft.variants.length} versions : ${MAX_VERSIONS} au plus`);
  }
  return problems;
}
