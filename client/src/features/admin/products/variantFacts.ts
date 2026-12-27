import { CONDITION_LABELS, OPTION_FIELDS } from "@/config/catalog";
import { batteryText } from "@/lib/battery";
import { formatPrice } from "@/lib/format";
import type { ProductKind } from "@/types/api";
import type { VariantDraft } from "./productDraft";

// L'appareil en une phrase, sur le reçu à droite de la feuille.
export function variantFacts(kind: ProductKind, variant: VariantDraft): string {
  const refurbished = variant.condition === "refurbished";
  const low = Number(variant.batteryHealth);
  return [
    CONDITION_LABELS[variant.condition],
    ...OPTION_FIELDS[kind].filter((field) => field.group !== "color").map((field) => variant.options[field.key] ?? ""),
    refurbished && low > 0 ? `batterie ${batteryText(low, Number(variant.batteryHealthMax) || null)}` : "",
    refurbished && variant.withBox !== null ? (variant.withBox ? "avec sa boîte" : "sans boîte") : "",
    Number(variant.price) > 0 ? formatPrice(Number(variant.price)) : "",
  ].filter(Boolean).join(", ");
}
