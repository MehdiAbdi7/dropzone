import type { ProductDetail } from "@/types/api";
import { type JourneyCondition, productJourney } from "./journey";
import JourneyBar from "./JourneyBar";
import { conditionChoices } from "./journeyChoices";

// Le parcours d'achat d'un appareil : il prépare les étapes et la liste que la page connaît déjà (l'état se lit sur le produit), puis
// laisse JourneyBar charger les autres à la première ouverture.
export function ProductJourney({
  product,
  condition,
  choice,
}: {
  product: ProductDetail;
  condition: JourneyCondition;
  // Ce que montre la fiche : une couleur, une variante.
  choice: string | null;
}) {
  return (
    <JourneyBar
      steps={productJourney(product, condition, choice)}
      context={{
        category: product.category.slug,
        brand: product.brand?.slug ?? null,
        series: product.series?.slug ?? null,
        product: product.slug,
      }}
      conditions={conditionChoices(product, condition)}
    />
  );
}
