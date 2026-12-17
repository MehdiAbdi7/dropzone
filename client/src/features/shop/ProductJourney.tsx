import { DEVICE_KINDS } from "@/config/catalog";
import type { Category, ProductDetail, ProductKind, SeriesPoster } from "@/types/api";
import { categoryJourney, type JourneyCondition, type JourneyStepKey, journeySteps, productJourney, seriesJourney, withChoice } from "./journey";
import JourneyBar from "./JourneyBar";
import { colorChoices, conditionChoices } from "./journeyChoices";

// Le parcours d'achat d'un produit : un Server Component qui prépare les étapes et les listes que la
// page connaît déjà (l'état et la couleur se lisent sur le produit), puis laisse JourneyBar charger
// les autres à la première ouverture. `current` est l'étape de la page ; « end » sur la fiche finale.
export function ProductJourney({
  product,
  current,
  condition,
  color,
  choice = null,
}: {
  product: ProductDetail;
  current: JourneyStepKey | "end";
  condition: JourneyCondition | null;
  color: string | null;
  // Le choix déjà fait sur l'étape en cours (la couleur de l'offre affichée).
  choice?: string | null;
}) {
  const steps = withChoice(journeySteps(productJourney(product, current, condition, color)), choice);
  return (
    <JourneyBar
      steps={steps}
      current={current}
      budget={DEVICE_KINDS.includes(product.category.kind)}
      context={{
        category: product.category.slug,
        brand: product.brand?.slug ?? null,
        series: product.series?.slug ?? null,
        product: product.slug,
      }}
      staticChoices={{
        ...(product.colors.length === 0 ? { condition: conditionChoices(product, condition) } : {}),
        ...(condition && product.colors.length > 0 ? { color: colorChoices(product, condition, color) } : {}),
      }}
    />
  );
}

// Le parcours de la page d'une catégorie, avec ou sans marque choisie. Son fond suit le thème, comme la page.
export function CategoryJourney({ category, brand }: { category: Category; brand: { name: string; slug: string } | null }) {
  const input = categoryJourney({ name: category.name, slug: category.slug }, brand, category.kind);
  return (
    <JourneyBar
      steps={journeySteps(input)}
      current={input.current}
      themed
      context={{ category: category.slug, brand: brand?.slug ?? null, series: null, product: null }}
      staticChoices={{}}
    />
  );
}

// Le parcours de la page d'une série : on y choisit le modèle.
export function SeriesJourney({ poster, kind }: { poster: SeriesPoster; kind?: ProductKind }) {
  return (
    <JourneyBar
      steps={journeySteps(seriesJourney(poster, kind))}
      current="model"
      budget
      context={{ category: poster.category.slug, brand: poster.brand.slug, series: poster.slug, product: null }}
      staticChoices={{}}
    />
  );
}
