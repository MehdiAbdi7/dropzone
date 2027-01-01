// La RAM d'un téléphone ou d'une tablette : fixée par le modèle, parfois par son stockage (01/01, remarque de Mehdi : « c'est un
// truc fixe, on ne le rentre pas à chaque fois »). En Go. Un PC n'est pas ici : la sienne change d'un appareil à l'autre.
// Apple ne la publie pas pour ses iPhone : valeurs lues dans Xcode (9to5Mac, MacRumors). Les autres viennent des marques.
import { normalizeText } from "./normalizeText.js";

const RAM: Record<string, number | Record<string, number>> = {
  "iPhone 11": 4,
  "iPhone 12 mini": 4,
  "iPhone 12 Pro": 6,
  "iPhone 13": 4,
  "iPhone 13 Pro Max": 6,
  "iPhone 14 Plus": 6,
  "iPhone 14 Pro": 6,
  "iPhone 14 Pro Max": 6,
  "iPhone 15": 6,
  "iPhone 15 Pro Max": 8,
  "iPhone 16": 8,
  "iPhone 16 Plus": 8,
  "iPhone 16 Pro Max": 8,
  "iPhone 16e": 8,
  "iPhone 17": 8,
  "iPhone 17 Pro": 12,
  "iPhone 17 Pro Max": 12,
  "iPhone 18 Pro": 12,
  "iPhone 18 Pro Max": 12,
  "iPad mini (6e génération)": 4,
  "iPad Air 13 pouces (M3)": 8,
  "Galaxy S21 Ultra": { "128 Go": 12, "256 Go": 12, "512 Go": 16 },
  "Galaxy S22 Ultra": { "128 Go": 8, "256 Go": 12, "512 Go": 12, "1 To": 12 },
  // 256 Go et 512 Go : 8 ou 12 Go selon le pays. La liste doit le dire.
  "Galaxy S23 Ultra": { "1 To": 12 },
  "Galaxy S24": 8,
  "Galaxy S24 Ultra": 12,
  "Redmi 15": { "256 Go": 8 },
  "Redmi Note 15": { "128 Go": 6, "256 Go": 8 },
};
const BY_NAME = new Map(Object.entries(RAM).map(([name, ram]) => [normalizeText(name), ram]));

// « 8 Go », ou null quand le modèle ne suffit pas pour le savoir.
export function ramOf(model: string, storage: string | undefined): string | null {
  const known = BY_NAME.get(normalizeText(model).trim());
  const size = typeof known === "object" ? known[storage ?? ""] : known;
  return size ? `${size} Go` : null;
}

// Ce que le formulaire ne demande plus : la RAM d'un téléphone ou d'une tablette se met toute seule à l'enregistrement.
export function withDeviceRam(kind: string, model: string, options: Record<string, string>): Record<string, string> {
  const ram = kind === "phone" || kind === "tablet" ? ramOf(model, options.Stockage) : null;
  return ram ? { ...options, RAM: ram } : options;
}
