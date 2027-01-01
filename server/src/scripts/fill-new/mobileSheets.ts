// Ce qui manquait aux fiches des téléphones et tablettes en stock (01/01) : caméra avant, résistance à l'eau, poids, dimensions.
// Relevé le 01/01/2027 chez les fabricants : pages « Caractéristiques techniques » de support.apple.com (en français), Samsung,
// mi.com, Google Store. Vivo X200 Ultra : GSMArena et Beebom, vivo.com ne le vend qu'en Chine.
export type Sheet = { name: string; specs: Record<string, string> };

const sheet = (name: string, front: string, water: string | null, weight: string, size: string): Sheet => ({
  name,
  specs: { "Caméra avant": front, ...(water ? { "Résistance à l'eau": water } : {}), Poids: weight, Dimensions: `${size} mm` },
});
const IP68_APPLE = "IP68, jusqu'à 6 m pendant 30 min";
const IP68_SAMSUNG = "IP68, jusqu'à 1,5 m pendant 30 min";
const CENTER_STAGE = "18 Mpx Center Stage";

// Hauteur × largeur × épaisseur.
export const MOBILES: Sheet[] = [
  sheet("iPhone 11", "12 Mpx", "IP68, jusqu'à 2 m pendant 30 min", "194 g", "150,9 × 75,7 × 8,3"),
  sheet("iPhone 12 mini", "12 Mpx", IP68_APPLE, "133 g", "131,5 × 64,2 × 7,4"),
  sheet("iPhone 12 Pro", "12 Mpx", IP68_APPLE, "187 g", "146,7 × 71,5 × 7,4"),
  sheet("iPhone 13", "12 Mpx", IP68_APPLE, "174 g", "146,7 × 71,5 × 7,65"),
  sheet("iPhone 13 Pro Max", "12 Mpx", IP68_APPLE, "238 g", "160,8 × 78,1 × 7,65"),
  sheet("iPhone 14 Plus", "12 Mpx", IP68_APPLE, "203 g", "160,8 × 78,1 × 7,8"),
  sheet("iPhone 14 Pro", "12 Mpx", IP68_APPLE, "206 g", "147,5 × 71,5 × 7,85"),
  sheet("iPhone 14 Pro Max", "12 Mpx", IP68_APPLE, "240 g", "160,7 × 77,6 × 7,85"),
  sheet("iPhone 15", "12 Mpx", IP68_APPLE, "171 g", "147,6 × 71,6 × 7,8"),
  sheet("iPhone 15 Pro Max", "12 Mpx", IP68_APPLE, "221 g", "159,9 × 76,7 × 8,25"),
  sheet("iPhone 16", "12 Mpx", IP68_APPLE, "170 g", "147,6 × 71,6 × 7,8"),
  sheet("iPhone 16 Plus", "12 Mpx", IP68_APPLE, "199 g", "160,9 × 77,8 × 7,8"),
  sheet("iPhone 16 Pro Max", "12 Mpx", IP68_APPLE, "227 g", "163 × 77,6 × 8,25"),
  sheet("iPhone 16e", "12 Mpx", IP68_APPLE, "167 g", "146,7 × 71,5 × 7,8"),
  sheet("iPhone 17", CENTER_STAGE, IP68_APPLE, "177 g", "149,6 × 71,5 × 7,95"),
  sheet("iPhone 17 Pro", CENTER_STAGE, IP68_APPLE, "204 g", "150 × 71,9 × 8,75"),
  sheet("iPhone 17 Pro Max", CENTER_STAGE, IP68_APPLE, "231 g", "163,4 × 78 × 8,75"),
  sheet("iPhone 18 Pro", CENTER_STAGE, IP68_APPLE, "211 g", "150 × 71,9 × 8,75"),
  sheet("iPhone 18 Pro Max", CENTER_STAGE, IP68_APPLE, "249 g", "163,4 × 78 × 8,75"),
  sheet("Galaxy S21 Ultra", "40 Mpx", IP68_SAMSUNG, "227 g", "165,1 × 75,6 × 8,9"),
  sheet("Galaxy S22 Ultra", "40 Mpx", IP68_SAMSUNG, "228 g", "163,3 × 77,9 × 8,9"),
  sheet("Galaxy S23 Ultra", "12 Mpx", IP68_SAMSUNG, "233 g", "163,4 × 78,1 × 8,9"),
  sheet("Galaxy S24", "12 Mpx", IP68_SAMSUNG, "167 g", "147 × 70,6 × 7,6"),
  sheet("Galaxy S24 Ultra", "12 Mpx", IP68_SAMSUNG, "232 g", "162,3 × 79 × 8,6"),
  sheet("Galaxy S25 Ultra", "12 Mpx", IP68_SAMSUNG, "218 g", "162,8 × 77,6 × 8,2"),
  sheet("Redmi 15", "8 Mpx", "IP64, éclaboussures", "214 g", "169,48 × 80,45 × 8,4"),
  // mi.com : IP65 en France et au Royaume-Uni, IP66 ailleurs.
  sheet("Redmi Note 15", "20 Mpx", "IP65 ou IP66 selon le pays, éclaboussures", "178 g", "164 × 75,42 × 7,35"),
  sheet("Xiaomi 15T Pro", "32 Mpx", "IP68, jusqu'à 3 m pendant 30 min", "210 g", "162,7 × 77,9 × 7,96"),
  sheet("Pixel 7 Pro", "10,8 Mpx", "IP68", "212 g", "162,9 × 76,6 × 8,9"),
  sheet("X200 Ultra", "50 Mpx", "IP68 et IP69", "229 g", "163,14 × 76,76 × 8,69"),
  sheet("iPad mini (6e génération)", "12 Mpx ultra grand-angle", null, "293 g", "195,4 × 134,8 × 6,3"),
  sheet("iPad Air 13 pouces (M3)", "12 Mpx Center Stage", null, "616 g", "280,6 × 214,9 × 6,1"),
  sheet("Galaxy Tab S10 Ultra", "12 Mpx et 12 Mpx ultra grand-angle", IP68_SAMSUNG, "718 g", "326,4 × 208,6 × 5,4"),
  sheet("Galaxy Tab S11", "12 Mpx", IP68_SAMSUNG, "469 g", "253,8 × 165,3 × 5,5"),
];
