// La requête de l'adresse (sans `?`) d'une page d'accessoire après un choix (26/12, demande de Mehdi : elle ne bougeait pas, copier
// le lien ramenait sur le premier choix). Comme les téléphones et les PC : la référence, qui désigne toujours le même article. Les
// choix écrits par une affiche (`?Couleur=…`) sont retirés, ils diraient l'ancien. Sans React.
export function pickerSearch(current: string, variant: { reference: string; options: Record<string, string> }): string {
  const query = new URLSearchParams(current);
  for (const key of Object.keys(variant.options)) query.delete(key);
  query.set("variante", variant.reference);
  return query.toString();
}
