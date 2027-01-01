import { type Palette, swatchOf } from "@/config/colors";

// Les petits calculs des affiches de séries, sans React : testés avec Vitest.

// Un pas de `delta` modèles à partir de `index`, sans jamais sortir de la série :
// on s'arrête sur le premier ou le dernier. Sert aux flèches ‹ › du sélecteur de modèles
// et aux flèches du clavier dans sa liste.
export function moveIndex(index: number, count: number, delta: number): number {
  return Math.max(0, Math.min(count - 1, index + delta));
}

const NEUTRAL_GLOW = "rgba(51, 88, 255, 0.35)";

// La lueur derrière la photo d'un modèle : la teinte de sa couleur (palette réglée dans
// Listes), éclaircie de 25 % vers le blanc (un Burgundy pur se perdrait dans le fond noir).
// Couleur sans teinte : le bleu de la marque.
export function glowColor(colorName: string | null, palette: Palette): string {
  const hex = colorName ? swatchOf(colorName, palette) : null;
  if (!hex) {
    return NEUTRAL_GLOW;
  }
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16);
    return Math.round(channel + (255 - channel) * 0.25);
  });
  return `rgba(${r}, ${g}, ${b}, 0.6)`;
}

type SpecIcon =
  | "screen"
  | "chip"
  | "camera"
  | "battery"
  | "plug"
  | "memory"
  | "storage"
  | "gpu"
  | "usage"
  | "system"
  | "keyboard"
  | "wrench"
  | "alert"
  | "eye"
  | "shield"
  | "truck"
  | "tag"
  | "cash"
  | "sim"
  | "wifi"
  | "sun"
  | "cycle"
  | "globe"
  | "box"
  | "store"
  | "phone"
  | "note"
  | "bolt"
  | "ruler"
  | "layers"
  | "color"
  | "check"
  | "weight"
  | "dot";

const SPEC_ICONS: Record<string, SpecIcon> = {
  Écran: "screen",
  Puce: "chip",
  Processeur: "chip",
  "Appareil photo": "camera",
  Batterie: "battery",
  Autonomie: "battery",
  Connecteur: "plug",
  Ports: "plug",
  Poids: "weight",
  "Poids et dimensions": "weight",
  RAM: "memory",
  Stockage: "storage",
  "Carte graphique": "gpu",
  Usage: "usage",
  Système: "system",
  // Les autres caractéristiques d'une fiche (FactSheet).
  "Détail du processeur": "chip",
  Technologie: "chip",
  "Type de mémoire": "memory",
  "Mémoire vidéo (VRAM)": "memory",
  "Graphique intégré": "gpu",
  "Taille de l'écran": "screen",
  Bords: "screen",
  Luminosité: "sun",
  Vidéo: "camera",
  Webcam: "camera",
  "Caméra avant": "camera",
  Charge: "bolt",
  "Charge rapide": "bolt",
  Puissance: "bolt",
  Courant: "bolt",
  "Cycle de charge": "cycle",
  Clavier: "keyboard",
  "Type de clavier": "keyboard",
  Connecteurs: "plug",
  Port: "plug",
  Câble: "plug",
  "Câble inclus": "plug",
  Réseau: "wifi",
  Réseaux: "wifi",
  Connectivité: "wifi",
  "Connectivité sans fil": "wifi",
  SIM: "sim",
  Taille: "ruler",
  Longueur: "ruler",
  Dimensions: "ruler",
  Matière: "layers",
  Collage: "layers",
  Boîtier: "layers",
  Couleur: "color",
  Modèle: "system",
  Contenu: "box",
  Format: "box",
  Dureté: "shield",
  Protection: "shield",
  Étanchéité: "shield",
  "Résistance à l'eau": "shield",
  Confidentialité: "eye",
  Compatibilité: "check",
  MagSafe: "check",
  Certification: "check",
  // L'état, la garantie et la livraison.
  "Pièces changées": "wrench",
  "Défauts visibles": "eye",
  Limites: "alert",
  "Santé batterie": "battery",
  "Le mot du magasin": "note",
  Garantie: "shield",
  Origine: "globe",
  Boîte: "box",
  Référence: "tag",
  Livraison: "truck",
  "Frais de livraison": "tag",
  Paiement: "cash",
  "Retrait au magasin": "store",
  Annulation: "cycle",
  "Une question ?": "phone",
};

export function specIcon(key: string): SpecIcon {
  return SPEC_ICONS[key] ?? "dot";
}
