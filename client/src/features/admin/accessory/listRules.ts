import { formatPrice } from "@/lib/format";

// La liste des accessoires d'un type sur téléphone : ce qu'on y cherche et ce qu'une ligne résume.

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

export function filterAccessories<T extends { name: string; maker: { id: number } | null }>(
  items: T[],
  q: string,
  makerId: number | "all",
): T[] {
  const words = plain(q).split(/\s+/).filter(Boolean);
  return items.filter(
    (item) => (makerId === "all" || item.maker?.id === makerId) && words.every((word) => plain(item.name).includes(word)),
  );
}

export function rowSummary({ minPrice, variantCount }: { minPrice: number; variantCount: number }): string {
  return variantCount > 1 ? `Dès ${formatPrice(minPrice)} · ${variantCount} versions` : formatPrice(minPrice);
}
