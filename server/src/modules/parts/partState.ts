// L'état d'une pièce, écrit à côté de son nom (« Récupérée · Compatible · 90 % »). Une pièce neuve d'origine n'a rien à
// dire. La fiche de réparation recopie ce texte, pour que le reçu dise ce qui a été posé.
export function partLabel(part: { name: string; salvaged: boolean; compatible: boolean; batteryHealth: number | null }): string {
  const state = [part.salvaged ? "récupérée" : null, part.compatible ? "compatible" : null, part.batteryHealth === null ? null : `${part.batteryHealth} %`].filter(Boolean);
  return state.length ? `${part.name} (${state.join(", ")})` : part.name;
}
