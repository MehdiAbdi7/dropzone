// La taille d'un appareil à côté des autres (25/12, idée de Mehdi : voir qu'un 18 Pro Max est plus grand qu'un 18 Pro). Elle vient de
// l'écran écrit au Catalogue : rien à saisir. 1 : toute la place de sa photo (device-card.css). Sans React.
import type { ProductKind } from "@/types/api";

// En pouces : l'écran qui prend toute la place, et le plus courant, pour un appareil dont le Catalogue ne dit pas la taille.
const SCREENS: Partial<Record<ProductKind, { full: number; usual: number }>> = {
  phone: { full: 6.9, usual: 6.6 },
  tablet: { full: 13, usual: 11 },
  laptop: { full: 16, usual: 14 },
};
// Un iPhone à bouton a de larges bords : son écran le ferait croire trop petit.
const WITH_BUTTON = /^iPhone (?:8|SE)\b/;

export function realSize({ name, specs = [] }: { name: string; specs?: [string, string][] }, kind: ProductKind): number {
  const screens = SCREENS[kind];
  if (!screens) return 1;
  const inches = parseFloat(specs.find(([key]) => key === "Écran")?.[1].replace(",", ".") ?? "") || screens.usual;
  const size = (inches / screens.full) * (WITH_BUTTON.test(name) ? 1.22 : 1);
  // Un PC de 17 ou 18 pouces dépasse un peu sa place, sans toucher son nom.
  return Math.round(Math.min(size, 1.04) * 100) / 100;
}
