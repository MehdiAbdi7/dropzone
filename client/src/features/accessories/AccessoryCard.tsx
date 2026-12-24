import ProductCard from "@/features/products/ProductCard";
import type { AccessoryItem } from "@/types/api";
import { accessoryHint } from "./filters";

// La carte d'un accessoire : celle de « Nos derniers arrivages » (24/12, demande de Mehdi : la même partout), mais elle ouvre la
// fenêtre d'achat au lieu de la fiche : on règle et on ajoute sans quitter la page. Sous le nom, ce qu'on choisira (« De 20 à 100 W »).
export default function AccessoryCard({ item, category, onOpen }: { item: AccessoryItem; category: { name: string; slug: string }; onOpen: () => void }) {
  const hint = accessoryHint(item);
  return (
    <ProductCard
      product={{ ...item, brand: item.maker?.name ?? null, category, hasNew: true, hasRefurbished: false }}
      chips={hint ? [hint] : []}
      sizes="(min-width: 640px) 330px, 46vw"
      priceLabel={item.hasRange ? "À partir de" : "Prix"}
      deco
      eager
      onOpen={onOpen}
    />
  );
}
