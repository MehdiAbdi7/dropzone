// Les emplacements du socle de l'accueil (06/11). Les emplacements nommés ont une place de
// départ pensée pour chaque catégorie (dans le front, stageLayout.ts) : le hero a un
// ordinateur, un smartphone, une tablette et 4 accessoires ; le bandeau des affaires, 3.
export const STAGE_SLOTS = {
  hero: ["laptop", "phone", "tablet", "accessory1", "accessory2", "accessory3", "accessory4"],
  deal: ["left", "center", "right"],
} as const;

export type StageName = keyof typeof STAGE_SLOTS;
export const STAGE_NAMES = Object.keys(STAGE_SLOTS) as StageName[];

// Et des emplacements en plus, ajoutés par le gérant (« extra-1 » à « extra-99 », 06/11).
// Une limite par socle garde l'accueil léger : chaque photo est une image à charger.
export const EXTRA_SLOT = /^extra-[1-9]\d?$/;
export const MAX_EXTRA_SLOTS = 20;

// Un socle de plus par catégorie (11/11) et par type d'accessoires (18/12) : la composition de photos de sa tuile. Même
// cadre et mêmes réglages que le socle de l'accueil, mais seulement six emplacements « en plus ».
export const COMPOSITION_STAGE = /^(category|type)-([1-9]\d{0,8})$/;
export const COMPOSITION_SLOT = /^extra-[1-6]$/;

// L'affiche d'un type d'accessoires (23/12, demande de Mehdi : une image entière, comme les séries, au lieu de photos à
// poser sur le socle). Rangée avec ses photos : même envoi, même ménage quand le type est supprimé.
export const COVER_SLOT = "cover";

export type CompositionKind = "category" | "type";

export const compositionStageName = (kind: CompositionKind, id: number) => `${kind}-${id}`;

// La sorte et le numéro d'un nom de socle (« type-3 »), ou null pour hero et deal.
export function compositionOf(stage: string): { kind: CompositionKind; id: number } | null {
  const match = COMPOSITION_STAGE.exec(stage);
  return match ? { kind: match[1] as CompositionKind, id: Number(match[2]) } : null;
}

export const isStageName = (stage: string) => (STAGE_NAMES as string[]).includes(stage) || COMPOSITION_STAGE.test(stage);

export function isSlotOf(stage: string, slot: string) {
  const composition = compositionOf(stage);
  if (composition) {
    return COMPOSITION_SLOT.test(slot) || (composition.kind === "type" && slot === COVER_SLOT);
  }
  const named = (STAGE_SLOTS as Record<string, readonly string[]>)[stage];
  return named !== undefined && (named.includes(slot) || EXTRA_SLOT.test(slot));
}
