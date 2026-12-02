// Les fiches importées écrivent « 14 FHD » : on dit « pouces » dans la phrase. `[\d,]` dans la garde : sans lui,
// la recherche reculait d'un chiffre sur « 14 pouces » et écrivait « 1 pouces4 pouces » (corrigé le 02/12).
export function withInches(screen: string): string {
  return screen.replace(/^(\d+(?:,\d+)?)(?![\d,]| ?pouce)/, "$1 pouces");
}
