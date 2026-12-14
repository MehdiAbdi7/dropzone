import { formatOptions, formatPrice } from "@/lib/format";
import type { Options } from "@/types/api";

// Ce que le client a rendu dans un échange, écrit (14/12). Les mêmes mots sur le ticket, la facture, la fenêtre de la
// commande et l'Historique.

// La couleur et la fiche d'état telles que l'appareil a été rendu (l'API les fige à l'échange).
export type ReceivedSheet = {
  color?: string;
  options?: Options;
  grade?: number | null;
  batteryHealth?: number | null;
  replacedParts?: string[];
  compatibleParts?: string[];
  defects?: string[];
  limitations?: string[];
  withBox?: boolean | null;
  details?: string | null;
};

// `price` : ce que le magasin a donné au client pour cet appareil.
export type ReturnedDevice = { modelName: string; price: number; received?: ReceivedSheet };

// « Apple iPhone 12 · 64 Go, Noir ».
export function tradeInName({ modelName, received }: ReturnedDevice): string {
  const variant = [formatOptions(received?.options ?? {}), received?.color].filter(Boolean).join(", ");
  return variant ? `${modelName} · ${variant}` : modelName;
}

// La fiche d'état, une information par ligne ; seulement ce qui a été saisi.
export function tradeInState(sheet: ReceivedSheet = {}): string[] {
  const summary = [
    sheet.grade ? `${sheet.grade}/10` : null,
    sheet.batteryHealth == null ? null : `batterie ${sheet.batteryHealth} %`,
    sheet.withBox == null ? null : sheet.withBox ? "avec sa boîte" : "sans boîte",
  ]
    .filter(Boolean)
    .join(" · ");
  const parts = (sheet.replacedParts ?? []).map((part) => (sheet.compatibleParts?.includes(part) ? `${part} (compatible)` : part));
  return [
    summary,
    sheet.defects?.length ? `Défauts : ${sheet.defects.join(", ")}` : "",
    parts.length ? `Pièces changées : ${parts.join(", ")}` : "",
    sheet.limitations?.length ? `Limitations : ${sheet.limitations.join(", ")}` : "",
    sheet.details ?? "",
  ].filter(Boolean);
}

// En une ligne, pour une liste : « Repris : Apple iPhone 12 · 64 Go, Noir (8/10) : 40 000 DA ».
export function tradeInLine(device: ReturnedDevice): string {
  const grade = device.received?.grade ? ` (${device.received.grade}/10)` : "";
  return `Repris : ${tradeInName(device)}${grade} : ${formatPrice(device.price)}`;
}
