import { useModelColorsQuery } from "@/features/admin/api/colorsApi";
import type { TradeInDraft } from "./exchange";

// La photo officielle de la couleur choisie ; sans elle (hors ligne, ou rôle sans accès), l'icône du téléphone.
export function useColorPhoto(draft: TradeInDraft) {
  const { data } = useModelColorsQuery(draft.model?.id ?? 0, { skip: !draft.model });
  return data?.colors.find((color) => color.name === draft.variant.options.Couleur)?.photoUrl ?? null;
}
