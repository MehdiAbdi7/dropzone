import { defectTip } from "@/features/products/ConditionReport";
import type { ProductDetail, Variant } from "@/types/api";

// Une fiche d'état qui dit vraiment la note, la batterie et la boîte : la seule qu'on
// montre en vitrine, à côté de « vous voyez la note, la batterie et tout ce qui a été
// changé ». Une annonce importée n'en dit souvent rien.
const isComplete = (unit: Variant) =>
  typeof unit.grade === "number" &&
  typeof unit.batteryHealth === "number" &&
  typeof unit.withBox === "boolean";

// L'affaire montrée sur l'accueil : d'abord une fiche complète, puis l'exemple le plus
// rassurant (un article offert, aucune limitation). Null s'il n'y a aucune affaire.
export function showcaseUnit(variants: Variant[]): Variant | null {
  const units = variants.filter(
    (variant) => variant.condition === "refurbished",
  );
  const free = (unit: Variant) => unit.limitations.length === 0;
  const gifted = (unit: Variant) => unit.gifts.length > 0;
  const preferences = [
    (unit: Variant) => isComplete(unit) && gifted(unit) && free(unit),
    (unit: Variant) => isComplete(unit) && free(unit),
    (unit: Variant) => isComplete(unit),
    (unit: Variant) => gifted(unit) && free(unit),
    free,
  ];
  for (const preference of preferences) {
    const found = units.find(preference);
    if (found) {
      return found;
    }
  }
  return units[0] ?? null;
}

// Le carrousel d'occasions de l'accueil (30/11, demande de Mehdi) : toujours les DERNIÈRES occasions ajoutées au stock, la plus récente
// d'abord, une diapositive par exemplaire (pas par modèle : deux occasions du même modèle ajoutées l'une après l'autre sont deux
// diapositives). `arrivals` : les cartes de GET /products?sort=arrivages&condition=affaire, déjà dans l'ordre d'ajout ; `details` : la
// fiche de chaque produit, par son slug. Une occasion dont la fiche manque ou qui n'est plus en stock est sautée. `max` : le nombre de diapositives.
export type AffairSlide = { product: ProductDetail; unit: Variant };

export function carouselSlides(
  arrivals: { slug: string; arrivalSku?: string }[],
  details: Record<string, ProductDetail | null | undefined>,
  max = 6,
): AffairSlide[] {
  const slides: AffairSlide[] = [];
  const seen = new Set<string>();
  for (const arrival of arrivals) {
    const product = details[arrival.slug];
    const unit = product?.variants.find((variant) => variant.sku === arrival.arrivalSku && variant.condition === "refurbished" && variant.stock > 0);
    if (!product || !unit || seen.has(unit.sku)) continue;
    seen.add(unit.sku);
    slides.push({ product, unit });
    if (slides.length === max) break;
  }
  return slides;
}

// La photo d'une diapositive : celle de CET exemplaire (26/11) si le gérant en a mis une, sinon la photo de sa couleur, sinon la
// première photo du produit. Null si le produit n'a aucune image (la diapositive montre alors un cadre vide, sans lien cassé).
export function slidePhoto(
  product: Pick<ProductDetail, "images" | "colors">,
  unit: Pick<Variant, "options" | "media">,
): string | null {
  const own = unit.media?.find((media) => media.kind === "photo");
  if (own) return own.url;
  const color = unit.options.Couleur;
  const ofColor = color
    ? product.colors.find((candidate) => candidate.name === color)?.photoUrl
    : null;
  return ofColor ?? product.images[0]?.url ?? null;
}

// Ce que dit la carte compacte du téléphone, ligne par ligne (30/11, demande de Mehdi : « chez DropZone on dit clairement ce qu'il y a sur
// le téléphone ») : chaque pièce changée avec son origine, chaque défaut visible avec ce qui le cache, chaque limitation. Les mêmes mots que la
// fiche complète. Rien à signaler : une seule ligne qui le dit.
export type SlideFact = {
  tone: "part" | "defect" | "limitation" | "clean";
  text: string;
};

export function slideFacts(
  unit: Pick<
    Variant,
    "replacedParts" | "compatibleParts" | "defects" | "limitations"
  >,
): SlideFact[] {
  const facts: SlideFact[] = [];
  for (const part of unit.replacedParts) {
    const origin = unit.compatibleParts?.includes(part)
      ? "compatible"
      : "d'origine";
    facts.push({ tone: "part", text: `${part} : pièce changée, ${origin}` });
  }
  for (const defect of unit.defects) {
    const tip = defectTip(defect);
    facts.push({ tone: "defect", text: tip ? `${defect} (${tip})` : defect });
  }
  for (const limitation of unit.limitations) {
    facts.push({ tone: "limitation", text: limitation });
  }
  return facts.length > 0
    ? facts
    : [{ tone: "clean", text: "Aucune pièce changée, aucun défaut" }];
}
