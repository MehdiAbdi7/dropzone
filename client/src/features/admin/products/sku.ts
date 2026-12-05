import type { VariantDraft } from "./productDraft";

// Les références (SKU) proposées par le formulaire : majuscules, chiffres et tirets, 40 caractères au plus (la règle de
// l'API), et jamais deux fois la même sur une fiche.

// Une valeur sans accents ni signes. « + » devient PLUS : « Galaxy S25 » et « Galaxy S25+ » restent différents.
export function skuPiece(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toUpperCase()
    .replace(/\+/g, "PLUS")
    .replace(/[^A-Z0-9]+/g, "");
}

// Le début de chaque mot du nom : « Coque antichoc transparente » et « Coque antichoc renforcée » ne se confondent pas.
export function namePrefix(name: string): string {
  const prefix = name
    .split(/\s+/)
    .map((word) => skuPiece(word).slice(0, 3))
    .filter(Boolean)
    .slice(0, 4)
    .join("");
  return prefix.length >= 3 ? prefix : "ART";
}

// Les morceaux joints par des tirets ; un doublon reçoit -2, -3… (36 caractères gardés pour laisser la place au numéro).
export function uniqueSku(parts: string[], taken: Iterable<string>): string {
  const used = new Set(taken);
  const root = parts.filter(Boolean).join("-").slice(0, 36);
  let candidate = root;
  for (let n = 2; used.has(candidate); n++) {
    candidate = `${root}-${n}`;
  }
  return candidate;
}

// Les variantes sans référence en reçoivent une, d'après le nom du produit et leurs options. Rend une copie : le
// brouillon du formulaire garde ses champs vides si l'API refuse l'envoi.
export function withSkus(variants: VariantDraft[], productName: string): VariantDraft[] {
  const taken = new Set(variants.map((variant) => variant.sku).filter(Boolean));
  return variants.map((variant) => {
    if (variant.sku) return variant;
    const sku = uniqueSku([namePrefix(productName), ...Object.values(variant.options).map(skuPiece)], taken);
    taken.add(sku);
    return { ...variant, sku };
  });
}
