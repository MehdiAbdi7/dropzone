// Copie de client/src/features/shop/modelTier.ts : le back-office trie comme la Boutique (copiesDuFront.test.ts).
// La gamme d'un modèle ou d'une série, lue dans son nom (24/12, demande de Mehdi : Pro Max, Pro, Plus puis le simple). L'ordre du
// Catalogue ne la suit pas (iPhone 18 : Pro puis Pro Max). Plus le chiffre est haut, plus le modèle est haut de gamme.
const TIERS: [RegExp, number][] = [
  [/ultra/, 9],
  [/pro (max|xl)/, 8],
  [/fold/, 7],
  [/\bpro\b/, 6],
  [/plus\b|\+/, 5],
  [/\bair\b/, 4],
  [/edge|flip/, 3],
  // « lite » en mot entier : un EliteBook n'est pas un modèle allégé.
  [/\bfe\b|mini|\bse\b|\blite\b|\d[ea]\b/, 1],
];
const SIMPLE = 2;

export function tierOf(name: string): number {
  // Sans les parenthèses : « (10e génération) » n'est pas un « 16e ».
  const plain = name.toLowerCase().replace(/\(.*?\)/g, "");
  return TIERS.find(([pattern]) => pattern.test(plain))?.[1] ?? SIMPLE;
}
