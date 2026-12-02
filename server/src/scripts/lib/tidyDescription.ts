// Corrige les descriptions déjà écrites par l'ancien générateur (fillNew.ts) : « batterie Jusqu'à… » et le système
// posé seul dans sa phrase (« iOS. »). `system` est la caractéristique « Système » de la fiche : on ne touche qu'à une
// phrase qui est exactement ce système, donc un texte écrit à la main reste tel quel. Rejouable.
export function tidyDescription(description: string, system: string | undefined): string {
  // « 1 pouces4 pouces » ou « 13 pouces,3 pouces » : la taille coupée en deux, recollée.
  const text = description
    .replace(/batterie Jusqu/g, "batterie jusqu")
    .replace(/(\d+) pouces(,\d+|\d+(?:,\d+)?) pouces/g, "$1$2 pouces");
  if (!system) {
    return text;
  }
  const alone = `. ${system}.`;
  const at = text.indexOf(`${alone} `) >= 0 ? text.indexOf(`${alone} `) : text.endsWith(alone) ? text.length - alone.length : -1;
  return at < 0 ? text : `${text.slice(0, at)}. Système : ${system}.${text.slice(at + alone.length)}`;
}
