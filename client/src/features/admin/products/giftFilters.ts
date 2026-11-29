// Le tri de la fenêtre « Choisir un cadeau » (29/11, demande de Mehdi), sans React : le même tri que la page Accessoires
// de la Boutique, le type (Coques, Verres incassables…) puis la marque du type (Spigen…), plus une recherche par nom.
// Séparé du composant pour être testé seul.
import type { GiftOption } from "@/features/admin/api/productsApi";

export type GiftFilters = { type: string | null; maker: string | null; query: string };

export const NO_GIFT_FILTER: GiftFilters = { type: null, maker: null, query: "" };

// Un accessoire sans type est rangé dans « Autres », comme le tri de la Boutique range les appareils sans marque.
const OTHERS = { name: "Autres", slug: "autres" };

const typeOf = (option: GiftOption) => option.type ?? OTHERS;

export type GiftChoice = { slug: string; name: string; logoUrl: string | null; count: number };

// Le nombre d'accessoires (pas de variantes) de chaque valeur, dans l'ordre où l'API les envoie (celui de la Boutique).
function countProducts(options: GiftOption[], key: (option: GiftOption) => { slug: string; name: string; logoUrl: string | null } | null) {
  const seen = new Map<string, { slug: string; name: string; logoUrl: string | null; products: Set<number> }>();
  for (const option of options) {
    const one = key(option);
    if (!one) continue;
    const entry = seen.get(one.slug) ?? { ...one, products: new Set<number>() };
    entry.products.add(option.productId);
    seen.set(one.slug, entry);
  }
  return [...seen.values()].map(({ products, ...one }): GiftChoice => ({ ...one, count: products.size }));
}

// Les types qui ont au moins un accessoire à offrir.
export function giftTypes(options: GiftOption[]): GiftChoice[] {
  return countProducts(options, (option) => ({ ...typeOf(option), logoUrl: null }));
}

// Les marques du type choisi. Aucune sur « Tous les types », ni pour un type sans marque (les verres incassables) :
// la rangée n'est alors pas affichée.
export function giftMakers(options: GiftOption[], type: string | null): GiftChoice[] {
  if (!type) {
    return [];
  }
  return countProducts(
    options.filter((option) => typeOf(option).slug === type),
    (option) => option.maker,
  );
}

// Sans accents ni majuscules : « ecran » trouve « Écran ».
const plain = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export function visibleGifts(options: GiftOption[], filters: GiftFilters): GiftOption[] {
  const words = plain(filters.query).split(/\s+/).filter(Boolean);
  return options.filter((option) => {
    if (filters.type && typeOf(option).slug !== filters.type) return false;
    if (filters.maker && option.maker?.slug !== filters.maker) return false;
    const text = plain(`${option.productName} ${option.details} ${option.maker?.name ?? ""}`);
    return words.every((word) => text.includes(word));
  });
}

export type GiftProduct = {
  productId: number;
  name: string;
  image: string | null;
  maker: GiftOption["maker"];
  variants: GiftOption[];
};

export type GiftSection = { type: { name: string; slug: string }; products: GiftProduct[] };

// Les accessoires à afficher, rangés par type (une rubrique par type, dans l'ordre de la Boutique), chacun avec ses variantes.
export function giftSections(options: GiftOption[]): GiftSection[] {
  const sections: GiftSection[] = [];
  for (const option of options) {
    const type = typeOf(option);
    let section = sections.find((one) => one.type.slug === type.slug);
    if (!section) {
      section = { type, products: [] };
      sections.push(section);
    }
    let product = section.products.find((one) => one.productId === option.productId);
    if (!product) {
      product = { productId: option.productId, name: option.productName, image: option.image, maker: option.maker, variants: [] };
      section.products.push(product);
    }
    product.variants.push(option);
  }
  return sections;
}
