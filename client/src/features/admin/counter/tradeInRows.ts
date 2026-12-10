import { tradeInPrice, type TradeInDraft } from "@/features/admin/exchange/exchange";
import { formatPrice } from "@/lib/format";

// Les lignes de la fenêtre « Détails » d'une reprise : seulement ce qui a été saisi.
export function tradeInRows(draft: TradeInDraft): { label: string; value: string }[] {
  const { variant } = draft;
  const price = tradeInPrice(draft);
  const rows: [string, string][] = [
    ...Object.entries(variant.options),
    ["Note d'état", variant.grade ? `${variant.grade}/10` : ""],
    ["Batterie", variant.batteryHealth ? `${variant.batteryHealth} %` : ""],
    ["Pièces remplacées", variant.replacedParts.join(", ")],
    ["Défauts", variant.defects.join(", ")],
    ["Limitations", variant.limitations.join(", ")],
    ["Boîte", variant.withBox === null ? "" : variant.withBox ? "Avec sa boîte" : "Sans boîte"],
    ["Garantie", variant.warrantyMonths ? `${variant.warrantyMonths} mois` : ""],
    ["Origine", variant.origin],
    ["Détails", variant.details],
    ["Prix de reprise", Number.isNaN(price) ? "" : formatPrice(price)],
  ];
  return rows.filter(([, value]) => value).map(([label, value]) => ({ label, value }));
}
