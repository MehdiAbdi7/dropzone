import type { Condition, ProductKind } from "../../generated/prisma/client.js";

// La part du prix de vente que le magasin a payée, par type d'appareil et par état (13/12, demande de Mehdi : remplir les prix
// d'achat manquants avec des valeurs logiques, en attendant les vrais). Les valeurs suivent celles déjà saisies dans le
// back-office (smartphones neufs autour de 82 %, occasions autour de 74 %, accessoires autour de 50 %) :
//  - un neuf se revend avec une petite marge, une occasion avec une plus grande (achat au particulier ou en lot) ;
//  - un PC d'occasion venu d'Europe garde la plus grande marge des appareils ;
//  - un accessoire se revend environ deux fois son prix d'achat.
export const PURCHASE_RATIO: Record<ProductKind, Record<Condition, number>> = {
  phone: { new: 0.82, refurbished: 0.74 },
  tablet: { new: 0.82, refurbished: 0.74 },
  laptop: { new: 0.85, refurbished: 0.72 },
  watch: { new: 0.8, refurbished: 0.7 },
  audiovisual: { new: 0.8, refurbished: 0.7 },
  accessory: { new: 0.5, refurbished: 0.5 },
};

// Un prix d'achat rond, comme un vrai : à 500 DA près pour un appareil, à 50 DA près pour un petit article.
export function estimatePurchasePrice(price: number, kind: ProductKind, condition: Condition): number {
  const step = price >= 20_000 ? 500 : 50;
  return Math.round((price * PURCHASE_RATIO[kind][condition]) / step) * step;
}
