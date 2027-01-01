// Les fiches des modèles que la liste du magasin contient et que la boutique n'a pas encore. Caractéristiques relevées chez les
// fabricants le 25/12/2026. Une fiche ne sert qu'à CRÉER un modèle absent : une fiche déjà en base n'est jamais modifiée.
import type { DeviceKind } from "./parseList.js";

export type NewSheet = {
  kind: DeviceKind;
  year: number;
  colors: { label: string; hex: string }[];
  // La phrase de présentation, en tête de la description.
  blurb: string;
  specs: Record<string, string>;
};

const PRO = "Windows 11 Pro";
const HOME = "Windows 11 Home";
const BLACK = [{ label: "Noir", hex: "#1f2020" }];
const GRAY = [{ label: "Gris", hex: "#8e9196" }];
const SILVER = [{ label: "Argent", hex: "#d8dade" }];

const TIGER_8 = "8 cœurs / 16 threads, 24 Mo de cache";
const LUNAR_5 = "8 cœurs (4P + 4LP-E) / 8 threads, 8 Mo de cache";

export const NEW_SHEETS: Record<string, NewSheet> = {
  // ---------- Xiaomi ----------
  "Redmi|Redmi 15": {
    kind: "phone",
    year: 2025,
    colors: [
      { label: "Midnight Black", hex: "#25272b" },
      { label: "Titan Gray", hex: "#b3a99d" },
      { label: "Sandy Purple", hex: "#c9b8d8" },
    ],
    blurb: "Le Redmi à très grand écran, pensé pour l'autonomie.",
    specs: {
      Puce: "Snapdragon 685",
      Écran: "6,9 pouces LCD FHD+, 144 Hz",
      Réseau: "4G",
      Batterie: "7 000 mAh, charge 33 W",
      Système: "Android 15 (HyperOS 2)",
      Connecteur: "USB-C",
      "Appareil photo": "50 Mpx principal",
    },
  },
  "Redmi|Redmi Note 15": {
    kind: "phone",
    year: 2026,
    colors: [
      { label: "Black", hex: "#1f2022" },
      { label: "Glacier Blue", hex: "#a9c4dc" },
      { label: "Mist Purple", hex: "#c5bdd6" },
    ],
    blurb: "Le Redmi Note à écran AMOLED lumineux et grande batterie.",
    specs: {
      Puce: "Snapdragon 6 Gen 3",
      Écran: "6,77 pouces AMOLED, 120 Hz",
      Réseau: "5G",
      Batterie: "5 520 mAh, charge 45 W",
      Système: "Android (HyperOS 2)",
      Connecteur: "USB-C",
      "Appareil photo": "108 Mpx principal et 8 Mpx ultra grand-angle",
    },
  },
  "Xiaomi|Xiaomi 15T Pro": {
    kind: "phone",
    year: 2025,
    colors: [
      { label: "Black", hex: "#1f2022" },
      { label: "Gray", hex: "#8b8d90" },
      { label: "Mocha Gold", hex: "#b59c84" },
    ],
    blurb: "Le haut de gamme de Xiaomi, avec trois appareils photo Leica dont un téléobjectif.",
    specs: {
      Puce: "Dimensity 9400+",
      Écran: "6,83 pouces AMOLED, 144 Hz",
      Réseau: "5G",
      Batterie: "5 500 mAh, charge 90 W, sans fil 50 W",
      Système: "Android 15 (HyperOS 2)",
      Connecteur: "USB-C",
      "Appareil photo": "50 Mpx principal, 50 Mpx téléobjectif et 12 Mpx ultra grand-angle, optiques Leica",
    },
  },

  // ---------- iPad ----------
  "Apple|iPad Air 13 pouces (M3)": {
    kind: "tablet",
    year: 2025,
    colors: [
      { label: "Gris sidéral", hex: "#7d7e80" },
      { label: "Bleu", hex: "#b7c9d9" },
      { label: "Mauve", hex: "#d6d0e2" },
      { label: "Lumière stellaire", hex: "#efe9df" },
    ],
    blurb: "Le grand iPad Air, avec la puce M3 et l'Apple Pencil Pro en option.",
    specs: {
      Puce: "Apple M3",
      Écran: "13 pouces Liquid Retina (LCD IPS)",
      Batterie: "Jusqu'à 10 h de navigation en Wi-Fi ou de vidéo",
      Système: "iPadOS",
      Connecteur: "USB-C",
      "Appareil photo": "12 Mpx grand-angle",
    },
  },

  // ---------- Dell ----------
  "Dell|G15 5511": {
    kind: "laptop",
    year: 2021,
    colors: GRAY,
    blurb: "Le PC gaming de Dell de 15,6 pouces, avec une carte graphique NVIDIA RTX.",
    specs: {
      Usage: "Gaming",
      Écran: "15,6 pouces Full HD",
      Système: HOME,
      Processeur: "Intel Core i5-11400H",
      "Carte graphique": "RTX 3050 4 Go",
      "Graphique intégré": "Intel UHD Graphics",
      "Détail du processeur": "6 cœurs / 12 threads, jusqu'à 4,5 GHz, 12 Mo de cache",
      Ports: "USB-C 3.2 (DisplayPort), 3 USB-A, HDMI, Ethernet RJ-45, prise casque/micro",
      "Type de clavier": "Pavé numérique, rétroéclairé selon la version",
      "Type de mémoire": "DDR4",
      "Mémoire graphique": "4 Go GDDR6",
      "Connectivité sans fil": "Wi-Fi 6, Bluetooth",
    },
  },
  "Dell|XPS 15 9510": {
    kind: "laptop",
    year: 2021,
    colors: SILVER,
    blurb: "Le portable de création de Dell, avec un écran à bords fins et un châssis en aluminium.",
    specs: {
      Ports: "2 USB-C Thunderbolt 4, USB-C 3.2, lecteur de cartes SD, prise casque/micro",
      Usage: "Création et multimédia",
      Écran: "15,6 pouces Full HD+ 500 nits",
      Système: HOME,
      "Type de clavier": "Rétroéclairé",
      Processeur: "Intel Core i7-11800H",
      "Carte graphique": "RTX 3050 Ti 4 Go",
      "Graphique intégré": "Intel UHD Graphics",
      "Détail du processeur": `${TIGER_8}, jusqu'à 4,6 GHz`,
      "Type de mémoire": "DDR4",
      "Mémoire graphique": "4 Go GDDR6",
      "Connectivité sans fil": "Wi-Fi 6, Bluetooth",
    },
  },
  "Dell|Inspiron 14 7420 2-in-1": {
    kind: "laptop",
    year: 2022,
    colors: SILVER,
    blurb: "L'ordinateur 2-en-1 de Dell, avec un écran tactile qui se replie en tablette.",
    specs: {
      Ports: "2 USB-C 3.2, USB-A, HDMI 1.4, lecteur de cartes SD, prise casque/micro",
      Usage: "2-en-1 tactile",
      Écran: "14 pouces Full HD+ tactile",
      Système: HOME,
      Processeur: "Intel Core i7-1255U",
      "Carte graphique": "Iris Xe",
      "Détail du processeur": "10 cœurs (2P + 8E) / 12 threads, jusqu'à 4,7 GHz, 12 Mo de cache",
      "Type de clavier": "Rétroéclairé selon la version",
      "Type de mémoire": "DDR4",
      "Graphique intégré": "Intel Iris Xe Graphics",
      "Connectivité sans fil": "Wi-Fi 6, Bluetooth",
    },
  },

  // ---------- HP ----------
  "HP|ENVY 15-ep1xx": {
    kind: "laptop",
    year: 2021,
    colors: SILVER,
    blurb: "Le portable de création de HP, avec un écran tactile et une carte graphique NVIDIA RTX.",
    specs: {
      Ports: "2 USB-C Thunderbolt 4, 2 USB-A, HDMI 2.0, lecteur microSD, prise casque/micro",
      Usage: "Création et multimédia",
      Écran: "15,6 pouces Full HD tactile",
      Système: HOME,
      "Type de clavier": "Rétroéclairé",
      Processeur: "Intel Core i7-11800H",
      "Carte graphique": "RTX 3060 6 Go",
      "Graphique intégré": "Intel UHD Graphics",
      "Détail du processeur": `${TIGER_8}, jusqu'à 4,6 GHz`,
      "Type de mémoire": "DDR4",
      "Mémoire graphique": "6 Go GDDR6",
      "Connectivité sans fil": "Wi-Fi 6, Bluetooth",
    },
  },
  "HP|ZBook Power G7": {
    kind: "laptop",
    year: 2020,
    colors: GRAY,
    blurb: "La station de travail de HP, avec une carte graphique professionnelle.",
    specs: {
      Ports: "USB-C Thunderbolt 3, 3 USB-A, HDMI 2.0, Ethernet RJ-45, prise casque/micro",
      Usage: "Station de travail",
      Écran: "15,6 pouces Full HD",
      Système: PRO,
      Processeur: "Intel Core i7-10850H",
      "Carte graphique": "Quadro T1000 4 Go",
      "Graphique intégré": "Intel UHD Graphics",
      "Détail du processeur": "6 cœurs / 12 threads, jusqu'à 5,1 GHz, 12 Mo de cache",
      "Type de clavier": "Rétroéclairé, pavé numérique",
      "Type de mémoire": "DDR4",
      "Mémoire graphique": "4 Go GDDR6",
      "Connectivité sans fil": "Wi-Fi 6, Bluetooth",
    },
  },
  "HP|ZBook Power G8": {
    kind: "laptop",
    year: 2021,
    colors: GRAY,
    blurb: "La station de travail de HP de 11e génération, avec une carte graphique professionnelle.",
    specs: {
      Ports: "USB-C Thunderbolt 4, 3 USB-A, HDMI 2.0, Ethernet RJ-45, prise casque/micro",
      Usage: "Station de travail",
      Écran: "15,6 pouces Full HD",
      Système: PRO,
      Processeur: "Intel Core i7-11850H",
      "Carte graphique": "T1200 4 Go",
      "Graphique intégré": "Intel UHD Graphics",
      "Détail du processeur": `${TIGER_8}, jusqu'à 4,8 GHz`,
      "Type de clavier": "Rétroéclairé, pavé numérique",
      "Type de mémoire": "DDR4",
      "Mémoire graphique": "4 Go GDDR6",
      "Connectivité sans fil": "Wi-Fi 6, Bluetooth",
    },
  },
  "HP|ZBook Fury 15 G8": {
    kind: "laptop",
    year: 2021,
    colors: GRAY,
    blurb: "La station de travail puissante de HP, certifiée pour les logiciels de conception.",
    specs: {
      Ports: "2 USB-C Thunderbolt 4, 2 USB-A, HDMI 2.0, Mini DisplayPort, Ethernet RJ-45, lecteur de cartes SD, prise casque/micro",
      Usage: "Station de travail",
      Écran: "15,6 pouces Full HD",
      Système: PRO,
      Processeur: "Intel Core i7-11800H",
      "Carte graphique": "T1200 4 Go",
      "Graphique intégré": "Intel UHD Graphics",
      "Détail du processeur": `${TIGER_8}, jusqu'à 4,6 GHz`,
      "Type de clavier": "Rétroéclairé, pavé numérique",
      "Type de mémoire": "DDR4",
      "Mémoire graphique": "4 Go GDDR6",
      "Connectivité sans fil": "Wi-Fi 6, Bluetooth",
    },
  },
  "HP|EliteBook X Flip G1i 14": {
    kind: "laptop",
    year: 2025,
    colors: SILVER,
    blurb: "Le 2-en-1 professionnel haut de gamme de HP, certifié Copilot+ PC, avec un écran tactile qui pivote à 360°.",
    specs: {
      Ports: "2 USB-C Thunderbolt 4, USB-A, HDMI 2.1, prise casque/micro",
      Usage: "2-en-1 tactile",
      Écran: "14 pouces WUXGA tactile",
      Système: PRO,
      Processeur: "Intel Core Ultra 5 238V",
      "Carte graphique": "Arc 130V",
      "Détail du processeur": `${LUNAR_5}, jusqu'à 4,7 GHz`,
      "Type de clavier": "Rétroéclairé",
      "Type de mémoire": "LPDDR5X",
      "Graphique intégré": "Intel Arc Graphics",
      "Connectivité sans fil": "Wi-Fi 7, Bluetooth",
    },
  },

  // ---------- Lenovo ----------
  "Lenovo|ThinkPad T15g Gen 2": {
    kind: "laptop",
    year: 2021,
    colors: BLACK,
    blurb: "Le ThinkPad le plus puissant de sa génération, avec une carte graphique NVIDIA RTX.",
    specs: {
      Ports: "2 USB-C Thunderbolt 4, USB-C 3.2, 2 USB-A, HDMI 2.1, Ethernet RJ-45, lecteur de cartes SD, prise casque/micro",
      Usage: "Station de travail",
      Écran: "15,6 pouces Full HD",
      Système: PRO,
      Processeur: "Intel Core i7-11850H",
      "Carte graphique": "RTX 3070 8 Go",
      "Graphique intégré": "Intel UHD Graphics",
      "Détail du processeur": `${TIGER_8}, jusqu'à 4,8 GHz`,
      "Type de clavier": "Rétroéclairé, pavé numérique, TrackPoint",
      "Type de mémoire": "DDR4",
      "Mémoire graphique": "8 Go GDDR6",
      "Connectivité sans fil": "Wi-Fi 6, Bluetooth",
    },
  },
  "Lenovo|ThinkPad E16 Gen 3": {
    kind: "laptop",
    year: 2025,
    colors: BLACK,
    blurb: "Le grand ThinkPad de 16 pouces, certifié Copilot+ PC, pour la bureautique professionnelle.",
    specs: {
      Ports: "USB-C Thunderbolt 4, USB-C, 2 USB-A, HDMI, Ethernet RJ-45, prise casque/micro",
      Usage: "Bureautique professionnelle",
      Écran: "16 pouces WUXGA",
      Système: PRO,
      Processeur: "Intel Core Ultra 5 228V",
      "Carte graphique": "Arc 130V",
      "Détail du processeur": `${LUNAR_5}, jusqu'à 4,5 GHz`,
      "Type de clavier": "Pavé numérique, TrackPoint, rétroéclairé selon la version",
      "Type de mémoire": "LPDDR5X",
      "Graphique intégré": "Intel Arc Graphics",
      "Connectivité sans fil": "Wi-Fi 6E ou 7 selon la version, Bluetooth",
    },
  },
};

// Les accessoires absents de la boutique, par nom : même règle, une fiche ne sert qu'à créer. Les variantes viennent de la liste.
export type AccessorySheet = {
  description: string;
  specs: Record<string, string>;
  image: "case" | "screen-protector" | "charger" | "cable";
};
export const ACCESSORY_SHEETS: Record<string, AccessorySheet> = {};
