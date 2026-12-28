import type { DocChoice } from "@/features/admin/documents/DocumentButtons";
import { labelDoc } from "@/lib/documents/documents";
import type { VariantDraft } from "./productDraft";

// L'étiquette d'un appareil : les options de sa variante (la couleur comprise), et la batterie d'une occasion.
const label = (variant: VariantDraft, productName: string, reference: string) =>
  labelDoc({
    name: productName,
    // Un lot de plusieurs pays : le pays sur l'étiquette, pour ne pas confondre deux boîtes identiques (28/12).
    details: [...Object.values(variant.options), variant.unitOrigins[reference], variant.batteryHealth && `${variant.batteryHealth}${variant.batteryHealthMax ? ` à ${variant.batteryHealthMax}` : ""}%`].filter(Boolean) as string[],
    price: Number(variant.price),
    reference,
  });

// Une référence par appareil ; sans appareil listé (accessoire, stock d'avant), celle de la variante.
const referencesOf = (variant: VariantDraft) => (variant.references.length > 0 ? variant.references : [variant.reference]);

// Un bouton d'impression par appareil (27/12, demande de Mehdi : une par une, c'est plus clair).
export function labelChoices(variants: VariantDraft[], productName: string): DocChoice[] {
  return variants.flatMap((variant) => {
    const references = referencesOf(variant);
    return references.map((reference) => ({
      name: variants.length === 1 && references.length === 1 ? "Étiquette code-barres" : `Étiquette ${reference}`,
      build: () => label(variant, productName, reference),
    }));
  });
}
