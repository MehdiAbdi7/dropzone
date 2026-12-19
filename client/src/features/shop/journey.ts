// Le parcours d'achat des pages d'un appareil (25/11, demande de Mehdi), sans React : les
// étapes (Catégorie, Marque et série, Modèle, État, Couleur), laquelle est en cours, où mène le bouton
// retour et les textes. Séparé du composant pour être testé seul.
import { CONDITION_LABELS } from "@/config/catalog";
import type { ProductDetail, ProductKind, SeriesPoster } from "@/types/api";
import { usesVariantViewer } from "./variantViewerRules";

export type JourneyStepKey = "category" | "brand" | "series" | "model" | "condition" | "color" | "type" | "article";

export type JourneyStep = {
  key: JourneyStepKey;
  label: string;
  // Le choix fait ; « À choisir » pour l'étape en cours ; null pour une étape à venir.
  value: string | null;
  // La page où ce choix se fait (pas la page courante) : l'étape « Série » mène à la page de la
  // marque, où les séries se choisissent. null quand elle ne peut pas encore se calculer.
  href: string | null;
  status: "done" | "current" | "todo";
  // L'étape de la page, quand le choix y est déjà fait (une offre affichée) : cochée, mais toujours « en cours ».
  chosen?: boolean;
  // Le titre de la page pour cette étape, quand il diffère de celui des autres produits.
  title?: string;
};

export type JourneyCondition = "new" | "refurbished";

export type JourneyInput = {
  category: { name: string; slug: string };
  // null = le produit est rangé dans « Autres ».
  brand: { name: string; slug: string } | null;
  // null = pas de série : l'étape est retirée.
  series: { name: string; slug: string } | null;
  // Le slug est celui du produit (`/produits/<slug>`).
  model: { name: string; slug: string } | null;
  // Un modèle sans couleurs n'a pas d'étape Couleur : après l'étape État, sa fiche finale.
  hasColors: boolean;
  // Un PC ou une tablette (05/12) : une seule étape finale, où l'on parcourt les variantes, avec ou sans couleurs.
  byVariant?: boolean;
  condition: JourneyCondition | null;
  color: string | null;
  // L'étape de la page affichée ; « end » sur la fiche finale, où tout est choisi.
  current: JourneyStepKey | "end";
};

const LABELS: Record<JourneyStepKey, string> = {
  category: "Catégorie",
  brand: "Marque",
  // Marque et série se choisissent sur la même page (11/12, remarque de Mehdi) : une seule étape.
  series: "Marque et série",
  model: "Modèle",
  condition: "État",
  // 25/11, demande de Mehdi : les offres s'affichent dans la visionneuse de couleurs, sans changer de page.
  color: "Couleur et offres",
  type: "Type",
  article: "Article",
};

const TITLES: Record<JourneyStepKey | "end", string> = {
  category: "Choisissez votre catégorie",
  brand: "Choisissez votre marque",
  series: "Choisissez la marque et la série",
  model: "Choisissez votre modèle",
  condition: "Neuf scellé ou occasion ?",
  color: "Choisissez la couleur et l'offre",
  type: "Choisissez le type",
  article: "Choisissez votre article",
  end: "Prêt à commander",
};

const ORDER: JourneyStepKey[] = ["category", "brand", "series", "model", "condition", "color"];

const BY_VARIANT = { label: "Votre appareil", title: "Choisissez votre appareil" };

export function journeyTitle(current: JourneyStepKey | "end", steps: JourneyStep[] = []): string {
  return steps.find((step) => step.key === current)?.title ?? TITLES[current];
}

// Les étapes d'un produit, dans l'ordre, sans celles qui n'existent pas pour lui.
export function journeySteps(input: JourneyInput): JourneyStep[] {
  // L'étape État est celle de tous les appareils (18/12, demande de Mehdi : Neuf ou Occasion d'abord, avant les couleurs).
  // La dernière étape est la visionneuse (page `/couleurs`) : celle des couleurs, ou celle des variantes (PC, tablettes).
  const viewer = input.hasColors || input.byVariant === true;
  const keys = ORDER.filter(
    (key) =>
      // La marque n'est une étape à part que sans série (« Autres ») : sinon elle se choisit avec la série.
      (key !== "brand" || !input.series) &&
      (key !== "series" || input.series) &&
      (key !== "color" || viewer),
  );
  // Sur la fiche finale, l'indice dépasse la dernière étape : aucune n'est en cours, toutes sont faites.
  const currentIndex = input.current === "end" ? keys.length : keys.indexOf(input.current);
  const brandSlug = input.brand?.slug ?? "autres";
  const categoryPage = `/boutique/${input.category.slug}`;
  const brandPage = `${categoryPage}/${brandSlug}`;

  const values: Record<Exclude<JourneyStepKey, "type" | "article">, string | null> = {
    category: input.category.name,
    brand: input.brand?.name ?? "Autres",
    series: input.series?.name ?? null,
    model: input.model?.name ?? null,
    condition: input.condition ? CONDITION_LABELS[input.condition] : null,
    color: input.color,
  };
  const hrefs: Record<Exclude<JourneyStepKey, "type" | "article">, string | null> = {
    category: "/boutique",
    brand: categoryPage,
    series: brandPage,
    // Le modèle se choisit sur l'affiche de la série ; sans série, sur la page de la marque.
    model: input.series && input.brand ? `${brandPage}/${input.series.slug}` : brandPage,
    condition: input.model ? `/produits/${input.model.slug}` : null,
    // La visionneuse s'ouvre dans l'état choisi : sans lui, la page du modèle renvoie à l'étape État.
    color:
      input.model && input.condition
        ? `/produits/${input.model.slug}/couleurs?etat=${input.condition === "new" ? "neuf" : "occasion"}`
        : null,
  };

  // `ORDER` ne contient que les étapes des appareils : celles des accessoires sont dans accessoryJourney.
  return (keys as Exclude<JourneyStepKey, "type" | "article">[]).map((key, index) => {
    const status = index < currentIndex ? "done" : index === currentIndex ? "current" : "todo";
    // Une étape « faite » sans choix : l'état d'un modèle vu en couleurs avant d'avoir choisi Neuf ou
    // Occasion (la page de référence des couleurs). On ne dit pas « choisi » pour un choix pas fait.
    const done = values[key] ?? (key === "condition" ? "Au choix" : null);
    return {
      key,
      label: LABELS[key],
      ...(key === "color" && input.byVariant ? BY_VARIANT : {}),
      value: status === "done" ? done : status === "current" ? "À choisir" : null,
      href: hrefs[key],
      status,
    };
  });
}

// Le parcours des accessoires (19/12, demande de Mehdi : le même bandeau que les autres catégories, en plus court) :
// Catégorie, Type, Article. Avec un seul type dans le catalogue, rien à choisir : l'étape Type est retirée.
export function accessoryJourney(
  category: JourneyInput["category"],
  type: { name: string; slug: string } | null,
  typeCount: number,
): JourneyStep[] {
  const withType = typeCount > 1;
  const choosingType = withType && !type;
  const step = (key: "category" | "type" | "article", status: JourneyStep["status"], value: string | null, href: string | null) => ({
    key,
    label: LABELS[key],
    value: status === "current" ? "À choisir" : status === "done" ? value : null,
    href,
    status,
  });
  return [
    step("category", "done", category.name, "/boutique"),
    ...(withType ? [step("type", choosingType ? "current" : "done", type?.name ?? null, `/boutique/${category.slug}`)] : []),
    step("article", choosingType ? "todo" : "current", null, null),
  ];
}

// La page des couleurs garde la même adresse quand une offre s'ouvre : l'étape en cours reste la même (retour et
// compteur ne bougent pas), mais elle montre le choix au lieu de « À choisir » (02/12).
export function withChoice(steps: JourneyStep[], value: string | null): JourneyStep[] {
  if (value === null) {
    return steps;
  }
  return steps.map((step) => (step.status === "current" ? { ...step, value, chosen: true } : step));
}

export function journeyProgress(steps: JourneyStep[]): { position: number | null; total: number; kicker: string } {
  const index = steps.findIndex((step) => step.status === "current");
  if (index === -1) {
    return { position: null, total: steps.length, kicker: "TOUT EST CHOISI" };
  }
  return { position: index + 1, total: steps.length, kicker: `ÉTAPE ${index + 1} SUR ${steps.length}` };
}

// Le bouton retour : la page de l'étape d'avant celle de la page courante ; sur la fiche finale
// (aucune étape en cours), la page de la dernière étape. Rien sur la première étape.
export function journeyBackHref(steps: JourneyStep[]): string | null {
  const index = steps.findIndex((step) => step.status === "current");
  if (index === -1) {
    return steps.at(-1)?.href ?? null;
  }
  return index > 0 ? steps[index - 1].href : null;
}

// Le parcours d'un produit : la page du choix de l'état, de la couleur ou la fiche finale.
export function productJourney(
  product: ProductDetail,
  current: JourneyStepKey | "end",
  condition: JourneyCondition | null,
  color: string | null,
): JourneyInput {
  return {
    category: { name: product.category.name, slug: product.category.slug },
    brand: product.brand,
    series: product.series,
    model: { name: product.name, slug: product.slug },
    hasColors: product.colors.length > 0,
    ...(usesVariantViewer(product.category.kind) ? { byVariant: true } : {}),
    condition,
    color,
    current,
  };
}

// Le parcours de la page d'une catégorie (11/12, demande de Mehdi : le montrer dès la catégorie choisie, sinon les
// premières étapes étaient comptées sans avoir été vues). Marque et série se choisissent ici : une seule étape. Les
// étapes d'après sont celles de la page d'une série, pour que le compte ne change pas en route.
export function categoryJourney(
  category: JourneyInput["category"],
  brand: JourneyInput["brand"],
  kind?: ProductKind,
): JourneyInput {
  // « Autres » : des produits sans marque ni série, on choisit directement le modèle.
  const others = brand?.slug === "autres";
  return {
    category,
    brand,
    // Pas encore choisie : le nom ne s'affiche pas, il sert seulement à garder l'étape.
    series: others ? null : { name: "", slug: "" },
    model: null,
    hasColors: true,
    ...(usesVariantViewer(kind) ? { byVariant: true } : {}),
    condition: null,
    color: null,
    current: others ? "model" : "series",
  };
}

// Le parcours de la page d'une série : on y choisit le modèle. On ne sait pas encore lequel, donc
// on ne sait pas s'il a des couleurs : l'étape Couleur est montrée, à venir.
export function seriesJourney(poster: SeriesPoster, kind?: ProductKind): JourneyInput {
  return {
    category: poster.category,
    brand: poster.brand,
    series: { name: poster.name, slug: poster.slug },
    model: null,
    hasColors: true,
    ...(usesVariantViewer(kind) ? { byVariant: true } : {}),
    condition: null,
    color: null,
    current: "model",
  };
}
