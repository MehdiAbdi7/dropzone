// La vraie identité des marques (26/12, demande de Mehdi) : leur logo, dans leurs couleurs, partout où leur nom est écrit.
// Les dessins (client/public/brands/) viennent de Simple Icons 16.36.0 (licence CC0), avec leurs couleurs ; Gigabyte est redessiné
// d'après l'image du magasin ; Redmi vient de Wikimedia Commons (« REDMI logo (red) »). Les marques restent la propriété de leurs détenteurs. Une marque absente d'ici reçoit le logo envoyé
// par le gérant, ou aucun.
type Drawing = {
  // Largeur sur hauteur du dessin, comme son `viewBox`.
  ratio: number;
  // Sa couleur. Absente : la marque s'écrit en noir ou en blanc, selon le thème (Apple, Honor, Sony).
  color?: string;
  // Plusieurs couleurs : la peinture du logo, `color` restant celle de sa tuile.
  paint?: string;
  // Une couleur trop foncée pour le thème sombre : le logo y est blanc sur une plaque de cette couleur.
  deep?: true;
  // Les lettres sont des trous dans le dessin : du blanc derrière, avec cet arrondi.
  holes?: string;
};

const LOGOS: Record<string, Drawing> = {
  acer: { ratio: 4.151, color: "#83b81a" },
  anker: { ratio: 4.356, color: "#00a7e1" },
  apple: { ratio: 0.815 },
  asus: { ratio: 4.843, color: "#00539b", deep: true },
  beats: { ratio: 0.781, color: "#e01f3d" },
  bose: { ratio: 8.493 },
  dell: { ratio: 1, color: "#007db8" },
  dji: { ratio: 1.695 },
  fitbit: { ratio: 1, color: "#00b0b9" },
  garmin: { ratio: 3.688 },
  gigabyte: { ratio: 7.418 },
  google: { ratio: 0.974, color: "#4285f4", paint: "conic-gradient(from 45deg, #4285f4 25%, #34a853 0 50%, #fbbc05 0 75%, #ea4335 0)" },
  honor: { ratio: 5.199 },
  hp: { ratio: 1, color: "#0096d6", holes: "50%" },
  huawei: { ratio: 1.327, color: "#ff0000" },
  jbl: { ratio: 1.782, color: "#ff3300" },
  lenovo: { ratio: 2.998, color: "#e2231a", holes: "0" },
  microsoft: { ratio: 1, color: "#00a4ef", paint: "conic-gradient(#7fba00 25%, #ffb900 0 50%, #00a4ef 0 75%, #f25022 0)" },
  motorola: { ratio: 1, color: "#e1140a", holes: "50%" },
  msi: { ratio: 0.822, color: "#ff0000" },
  nokia: { ratio: 4.25, color: "#005aff" },
  oneplus: { ratio: 1, color: "#f5010c" },
  oppo: { ratio: 4.207, color: "#2d683d", deep: true },
  razer: { ratio: 1, color: "#44d62c" },
  redmi: { ratio: 4.31, color: "#e60042" },
  samsung: { ratio: 6.543, color: "#1428a0", deep: true },
  sony: { ratio: 5.682 },
  toshiba: { ratio: 6.565, color: "#ff0000" },
  vivo: { ratio: 3.813, color: "#415fff" },
  xiaomi: { ratio: 1, color: "#ff6900", holes: "30%" },
};

// Les noms de gamme qui portent le logo de leur fabricant : « iPhone » dans
// Smartphones, « MacBook » dans PC portables, « Galaxy », « Pixel »…
const ALIASES: Record<string, string> = {
  iphone: "apple",
  ipad: "apple",
  macbook: "apple",
  "apple-watch": "apple",
  airpods: "apple",
  galaxy: "samsung",
  pixel: "google",
  poco: "xiaomi",
  surface: "microsoft",
};

export type BrandLook = Drawing & {
  file: string;
  // Le logo est le nom écrit (SAMSUNG, vivo) : inutile de le répéter à côté. Un symbole (la pomme) a besoin du nom.
  named: boolean;
  // Hauteur et largeur, pour un symbole haut de 1 : un logo écrit en long paraît aussi grand avec moins de hauteur.
  tall: number;
  wide: number;
};

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// « iPhone » → la pomme d'Apple ; « Realme » → null. `url` : le logo choisi dans la bibliothèque pour un nom qu'on ne connaît pas.
export function brandLook(name: string, url: string | null = null): BrandLook | null {
  const slug = slugify(name);
  const key = [slug, ALIASES[slug], /^\/brands\/([a-z0-9-]+)\.svg$/.exec(url ?? "")?.[1]].find((one) => one !== undefined && Object.hasOwn(LOGOS, one));
  if (!key) return null;
  const { ratio } = LOGOS[key];
  const tall = Math.min(1, 1.28 / Math.sqrt(ratio));
  return { ...LOGOS[key], file: `/brands/${key}.svg`, named: ratio > 1.5, tall, wide: tall * ratio };
}

// Une marque a-t-elle quelque chose à montrer ? La base peut ne pas avoir de logo alors que la bibliothèque le connaît par son nom.
export const hasLogo = (name: string, url: string | null): boolean => url !== null || brandLook(name) !== null;

export const findLibraryLogo = (name: string): string | null => brandLook(name)?.file ?? null;

// « Samsung Galaxy S25 » à côté du logo SAMSUNG : « Galaxy S25 ».
export const withoutBrand = (name: string, brand: string): string => (name.toLowerCase().startsWith(`${brand.toLowerCase()} `) ? name.slice(brand.length + 1) : name);
