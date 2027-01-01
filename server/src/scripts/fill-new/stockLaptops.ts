// Ce qui manquait aux fiches des PC en stock (01/01) : type et vitesse de la RAM, webcam, batterie, dimensions.
// Relevé le 01/01/2027 : manuels dell.com, PSREF de Lenovo, hp.com, support.apple.com, support.microsoft.com, asus.com ; à défaut
// Notebookcheck et LaptopMedia. Une valeur que les sources ne donnent pas, ou qu'elles contredisent, n'est pas écrite.
// Dimensions : largeur × profondeur × épaisseur la plus grande.
import { normalizeText } from "../../utils/normalizeText.js";
import type { Sheet } from "./mobileSheets.js";

const sheet = (name: string, memory: string | null, webcam: string | null, battery: string | null, size: string | null, more: Record<string, string> = {}): Sheet => ({
  name,
  specs: {
    ...(memory ? { "Type de mémoire": memory } : {}),
    ...(webcam ? { Webcam: webcam } : {}),
    ...(battery ? { Batterie: battery } : {}),
    ...(size ? { Dimensions: `${size} mm` } : {}),
    ...more,
  },
});
const HD = "HD 720p";
const FHD = "Full HD 1080p";

export const STOCK_LAPTOPS: Sheet[] = [
  sheet("EliteBook X Flip G1i 14", "LPDDR5X 8533 MHz", "5 Mpx", "68 Wh", "313,9 × 219,9 × 14,7"),
  sheet("ZBook Power G7", "DDR4 2933 MHz", null, "83 Wh", "359,4 × 233,9 × 22,9"),
  sheet("ZBook Power G8", "DDR4 3200 MHz", HD, "83 Wh", "359,4 × 233,9 × 22,8"),
  sheet("ZBook Fury 15 G7", "DDR4 2666 MHz", HD, "94 Wh", "357 × 242,5 × 25,9"),
  sheet("ZBook Fury 15 G8", "DDR4 3200 MHz", HD, "94 Wh", "361 × 242,5 × 26"),
  sheet("ENVY 15-ep1xx", "DDR4 3200 MHz", null, "83 Wh", null),
  sheet("HP Elitebook 860 G11", "DDR5 5600 MHz", null, "56 Wh", "358,8 × 251,3 × 16,3"),
  sheet("EliteBook 845 G10", "DDR5 5600 MHz", null, "51 Wh", "315,6 × 224 × 19,2"),
  sheet("EliteBook 645 G11", "DDR5 4800 MHz", "5 Mpx", null, "318,5 × 224,3 × 16,8"),
  sheet("ProBook 440 G10", "DDR4 3200 MHz", HD, null, "321,9 × 213,9 × 19,9"),
  sheet("ProBook 455 G10", "DDR4 3200 MHz", null, null, "359,4 × 233,9 × 19,9"),
  sheet("Victus 15", "DDR5 5600 MHz", null, "52,5 ou 70 Wh selon la version", null),
  sheet("Pavilion x360", "DDR4 3200 MHz", null, "43 Wh", null),
  sheet("Elite Dragonfly Chromebook", "LPDDR4X 4266 MHz", null, "50 Wh", "294,5 × 221,8 × 16,6"),
  sheet("Inspiron 14 7420 2-in-1", "DDR4 3200 MHz", null, "41 ou 54 Wh selon la version", "314 × 227,5 × 17,9"),
  sheet("XPS 15 9510", "DDR4 3200 MHz", HD, "56 ou 86 Wh selon la version", "344,4 × 230,3 × 18"),
  sheet("G15 5511", "DDR4 3200 MHz", HD, "56 ou 86 Wh selon la version", "357,3 × 272,1 × 25,3"),
  sheet("Latitude 5440", "DDR4 3200 MHz", FHD, "42 ou 54 Wh selon la version", "321,4 × 212 × 21"),
  sheet("Latitude 5540", "DDR4 3200 MHz", null, "42 ou 54 Wh selon la version", "357,8 × 233,3 × 22,8"),
  sheet("Latitude 7440", "LPDDR5 4800 MHz", FHD, "38 ou 57 Wh selon la version", "313 × 220,2 × 18"),
  sheet("Latitude 7400", "DDR4 2400 MHz", null, "42 ou 60 Wh selon la version", "321,4 × 214,1 × 18,2"),
  sheet("Pro 14 Plus", "DDR5 5600 MHz", null, "45 ou 55 Wh selon la version", null),
  sheet("Pro 16", "DDR5 5600 MHz", null, "45 ou 55 Wh selon la version", null),
  sheet("Pro Max 16", "DDR5 5600 MHz", FHD, "64 ou 96 Wh selon la version", "358 × 256 × 19,1"),
  sheet("ThinkPad T15g Gen 2", "DDR4 3200 MHz", HD, "94 Wh", "375,4 × 252,3 × 31,5"),
  sheet("ThinkPad E16 Gen 3", "LPDDR5X 8533 MHz", FHD, "48 ou 64 Wh selon la version", "356 × 249 × 22"),
  sheet("ThinkPad X1 Carbon Gen 10", "LPDDR5 5200 MHz", FHD, "57 Wh", null),
  sheet("ThinkPad T14s Gen 3", "LPDDR5 4800 MHz", FHD, "57 Wh", null),
  sheet("LOQ 15IAX9E", "DDR5 4800 MHz", HD, "57 Wh", "359,3 × 236 × 23"),
  sheet("Modern 14", "DDR4 2666 MHz", HD, null, "319 × 220,2 × 16,9"),
  sheet("Vivobook 14", "DDR4 3200 MHz", null, null, null),
  sheet("Vivobook 15", "DDR4 3200 MHz", null, null, null),
  sheet("Zenbook", "DDR4 2933 MHz", null, null, null),
  sheet("E510KA", "DDR4", null, "42 Wh", "360,2 × 236,4 × 18,1", { "Connectivité sans fil": "Wi-Fi 5, Bluetooth 5.1" }),
  sheet("ExpertBook BM1403CDA", "DDR5", null, null, null),
  sheet("ROG Strix SCAR 15 G533QS", "DDR4 3200 MHz", null, null, null),
  sheet("ZenBook 14 OLED", "LPDDR5 4800 MHz", null, "75 Wh", null),
  sheet("Zenbook 15 OLED", "LPDDR5 6400 MHz", "Full HD avec reconnaissance du visage", "67 Wh", null),
  sheet("Aspire A515-58P", "LPDDR5", HD, null, null),
  sheet("Nitro V 16", "DDR5 5600 MHz", null, null, null),
  sheet("G5", "DDR4 2933 MHz", null, null, null),
  sheet("MagicBook 14", "DDR4 3200 MHz", HD, "56 Wh", null),
  sheet("Surface Pro 7+", "LPDDR4X", "5 Mpx à l'avant, 8 Mpx à l'arrière", null, "292 × 201 × 8,5"),
  sheet("MacBook Air 13 pouces M2", "mémoire unifiée", FHD, "52,6 Wh", "304,1 × 215 × 11,3", { "Type de clavier": "Magic Keyboard rétroéclairé, Touch ID", "Connectivité sans fil": "Wi-Fi 6, Bluetooth 5.3" }),
  sheet("MacBook Pro 16 pouces M4 Max", "mémoire unifiée", "12 Mpx Center Stage", "100 Wh, jusqu'à 21 h de vidéo", "355,7 × 248,1 × 16,8", { "Type de clavier": "Magic Keyboard rétroéclairé, Touch ID", "Connectivité sans fil": "Wi-Fi 6E, Bluetooth 5.3" }),
];

// Le type et la vitesse de la RAM d'un PC déjà relevé, quand la liste du magasin ne donne que sa taille.
const MEMORY = new Map(STOCK_LAPTOPS.map(({ name, specs }) => [normalizeText(name), specs["Type de mémoire"]]));
export function laptopMemoryOf(model: string): string | undefined {
  return MEMORY.get(normalizeText(model).trim());
}
