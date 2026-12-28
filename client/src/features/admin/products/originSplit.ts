// La répartition d'un lot venu de plusieurs pays (28/12), sans React. Le total ne change pas tout seul : un pays ajouté
// prend un appareil au plus gros, un pays retiré rend les siens au premier.
export type OriginSplit = { origin: string; quantity: number }[];

export const splitTotal = (split: OriginSplit) => split.reduce((sum, part) => sum + part.quantity, 0);
export const splitLabel = (split: OriginSplit) => split.map((part) => `${part.origin} ${part.quantity}`).join(", ");

export function withCountries(split: OriginSplit, countries: string[], total: number): OriginSplit {
  let freed = 0;
  const next = split.flatMap((part) => {
    if (countries.includes(part.origin)) return [{ ...part }];
    freed += part.quantity;
    return [];
  });
  if (next.length > 0) next[0].quantity += freed;
  for (const origin of countries.filter((country) => !next.some((part) => part.origin === country))) {
    if (next.length === 0) {
      next.push({ origin, quantity: Math.max(freed || total, 1) });
      continue;
    }
    // Jamais plus que le nombre d'appareils : sans place à prendre ni à remplir, le pays n'est pas ajouté.
    const biggest = next.reduce((a, b) => (b.quantity > a.quantity ? b : a));
    if (splitTotal(next) >= total) {
      if (biggest.quantity <= 1) continue;
      biggest.quantity -= 1;
    }
    next.push({ origin, quantity: 1 });
  }
  return next;
}

export const withCountryCount = (split: OriginSplit, origin: string, quantity: number): OriginSplit =>
  split.map((part) => (part.origin === origin ? { ...part, quantity } : part)).filter((part) => part.quantity > 0);
