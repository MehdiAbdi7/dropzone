// Les fiches « vitrine » : des modèles que le magasin n'a pas en stock mais que le client doit voir quand il
// désactive « En stock » (28/12, demande de Mehdi). Caractéristiques des versions mondiales, relevées sur mi.com.
// Clé : « Fabricant|Nom » du modèle (device_models).
export const CATALOG_SHEETS: Record<string, { blurb: string; specs: Record<string, string> }> = {
  "Redmi|Redmi Note 14": {
    blurb: "Le Redmi Note à écran AMOLED 120 Hz et appareil photo stabilisé de 108 Mpx.",
    specs: {
      Puce: "Dimensity 7025-Ultra",
      Écran: "6,67 pouces AMOLED FHD+, 120 Hz",
      Réseau: "5G",
      Batterie: "5 110 mAh, charge 45 W",
      Connecteur: "USB-C",
      "Appareil photo": "108 Mpx stabilisé, 8 Mpx ultra grand-angle et 2 Mpx macro",
    },
  },
  "Redmi|Redmi Note 14 Pro": {
    blurb: "Le Redmi Note Pro à capteur 200 Mpx, résistant à l'eau.",
    specs: {
      Puce: "Dimensity 7300-Ultra",
      Écran: "6,67 pouces AMOLED 1.5K, 120 Hz",
      Réseau: "5G",
      Batterie: "5 110 mAh, charge 45 W",
      Connecteur: "USB-C",
      "Appareil photo": "200 Mpx stabilisé, 8 Mpx ultra grand-angle et 2 Mpx macro",
    },
  },
  "Redmi|Redmi Note 14 Pro+": {
    blurb: "Le plus complet des Redmi Note 14, avec la charge 120 W.",
    specs: {
      Puce: "Snapdragon 7s Gen 3",
      Écran: "6,67 pouces AMOLED 1.5K, 120 Hz",
      Réseau: "5G",
      Batterie: "5 110 mAh, charge 120 W",
      Connecteur: "USB-C",
      "Appareil photo": "200 Mpx stabilisé, 8 Mpx ultra grand-angle et 2 Mpx macro",
    },
  },
  "Redmi|Redmi Note 12": {
    blurb: "Le Redmi Note à écran AMOLED 120 Hz, simple et endurant.",
    specs: {
      Puce: "Snapdragon 685",
      Écran: "6,67 pouces AMOLED FHD+, 120 Hz",
      Réseau: "4G",
      Batterie: "5 000 mAh, charge 33 W",
      Connecteur: "USB-C",
      "Appareil photo": "50 Mpx principal, 8 Mpx ultra grand-angle et 2 Mpx macro",
    },
  },
  "Redmi|Redmi Note 12 Pro": {
    blurb: "Le Redmi Note Pro à photo stabilisée et charge 67 W.",
    specs: {
      Puce: "Dimensity 1080",
      Écran: "6,67 pouces AMOLED FHD+, 120 Hz",
      Réseau: "5G",
      Batterie: "5 000 mAh, charge 67 W",
      Connecteur: "USB-C",
      "Appareil photo": "50 Mpx stabilisé, 8 Mpx ultra grand-angle et 2 Mpx macro",
    },
  },
  "Redmi|Redmi Note 13": {
    blurb: "Le Redmi Note à capteur 108 Mpx et écran AMOLED 120 Hz.",
    specs: {
      Puce: "Snapdragon 685",
      Écran: "6,67 pouces AMOLED FHD+, 120 Hz",
      Réseau: "4G",
      Batterie: "5 000 mAh, charge 33 W",
      Connecteur: "USB-C",
      "Appareil photo": "108 Mpx principal, 8 Mpx ultra grand-angle et 2 Mpx macro",
    },
  },
  "Redmi|Redmi Note 13 Pro": {
    blurb: "Le Redmi Note Pro à capteur 200 Mpx et charge 67 W.",
    specs: {
      Puce: "Snapdragon 7s Gen 2",
      Écran: "6,67 pouces AMOLED 1.5K, 120 Hz",
      Réseau: "5G",
      Batterie: "5 100 mAh, charge 67 W",
      Connecteur: "USB-C",
      "Appareil photo": "200 Mpx stabilisé, 8 Mpx ultra grand-angle et 2 Mpx macro",
    },
  },
  "Redmi|Redmi Note 13 Pro+": {
    blurb: "Le plus complet des Redmi Note 13, écran incurvé et charge 120 W.",
    specs: {
      Puce: "Dimensity 7200-Ultra",
      Écran: "6,67 pouces AMOLED incurvé 1.5K, 120 Hz",
      Réseau: "5G",
      Batterie: "5 000 mAh, charge 120 W",
      Connecteur: "USB-C",
      "Appareil photo": "200 Mpx stabilisé, 8 Mpx ultra grand-angle et 2 Mpx macro",
    },
  },
  "Xiaomi|Xiaomi 13": {
    blurb: "Le Xiaomi compact à photo Leica.",
    specs: {
      Puce: "Snapdragon 8 Gen 2",
      Écran: "6,36 pouces AMOLED, 120 Hz",
      Réseau: "5G",
      Batterie: "4 500 mAh, charge 67 W",
      Connecteur: "USB-C",
      "Appareil photo": "Triple capteur Leica, 50 Mpx principal",
    },
  },
  "Xiaomi|Xiaomi 13T": {
    blurb: "La photo Leica à prix plus doux.",
    specs: {
      Puce: "Dimensity 8200-Ultra",
      Écran: "6,67 pouces AMOLED, 144 Hz",
      Réseau: "5G",
      Batterie: "5 000 mAh, charge 67 W",
      Connecteur: "USB-C",
      "Appareil photo": "Triple capteur Leica, 50 Mpx principal",
    },
  },
  "Xiaomi|Xiaomi 13T Pro": {
    blurb: "La version Pro du 13T, avec la charge 120 W.",
    specs: {
      Puce: "Dimensity 9200+",
      Écran: "6,67 pouces AMOLED, 144 Hz",
      Réseau: "5G",
      Batterie: "5 000 mAh, charge 120 W",
      Connecteur: "USB-C",
      "Appareil photo": "Triple capteur Leica, 50 Mpx principal",
    },
  },
  "Xiaomi|Xiaomi 14": {
    blurb: "Le haut de gamme compact de Xiaomi.",
    specs: {
      Puce: "Snapdragon 8 Gen 3",
      Écran: "6,36 pouces LTPO AMOLED, 120 Hz",
      Réseau: "5G",
      Batterie: "4 610 mAh, charge 90 W",
      Connecteur: "USB-C",
      "Appareil photo": "Triple capteur Leica de 50 Mpx",
    },
  },
  "Xiaomi|Xiaomi 14T": {
    blurb: "Grand écran fluide et photo Leica.",
    specs: {
      Puce: "Dimensity 8300-Ultra",
      Écran: "6,67 pouces AMOLED, 144 Hz",
      Réseau: "5G",
      Batterie: "5 000 mAh, charge 67 W",
      Connecteur: "USB-C",
      "Appareil photo": "Triple capteur Leica, 50 Mpx principal",
    },
  },
  "Xiaomi|Xiaomi 14T Pro": {
    blurb: "La version Pro du 14T, avec la charge 120 W.",
    specs: {
      Puce: "Dimensity 9300+",
      Écran: "6,67 pouces AMOLED, 144 Hz",
      Réseau: "5G",
      Batterie: "5 000 mAh, charge 120 W",
      Connecteur: "USB-C",
      "Appareil photo": "Triple capteur Leica, 50 Mpx principal",
    },
  },
  "Xiaomi|Xiaomi 15": {
    blurb: "Le Xiaomi compact à puce Snapdragon 8 Elite.",
    specs: {
      Puce: "Snapdragon 8 Elite",
      Écran: "6,36 pouces LTPO AMOLED, 120 Hz",
      Réseau: "5G",
      Batterie: "5 240 mAh, charge 90 W",
      Connecteur: "USB-C",
      "Appareil photo": "Triple capteur Leica de 50 Mpx",
    },
  },
  "Xiaomi|Xiaomi 15 Ultra": {
    blurb: "Le Xiaomi le plus poussé en photo.",
    specs: {
      Puce: "Snapdragon 8 Elite",
      Écran: "6,73 pouces LTPO AMOLED, 120 Hz",
      Réseau: "5G",
      Batterie: "5 410 mAh, charge 90 W",
      Connecteur: "USB-C",
      "Appareil photo": "Quatre capteurs Leica, téléobjectif 200 Mpx",
    },
  },
  "Xiaomi|Poco F6": {
    blurb: "La puissance au meilleur prix.",
    specs: {
      Puce: "Snapdragon 8s Gen 3",
      Écran: "6,67 pouces AMOLED, 120 Hz",
      Réseau: "5G",
      Batterie: "5 000 mAh, charge 90 W",
      Connecteur: "USB-C",
      "Appareil photo": "50 Mpx stabilisé et 8 Mpx ultra grand-angle",
    },
  },
  "Xiaomi|Poco X6 Pro": {
    blurb: "Un Poco taillé pour le jeu.",
    specs: {
      Puce: "Dimensity 8300-Ultra",
      Écran: "6,67 pouces AMOLED 1.5K, 120 Hz",
      Réseau: "5G",
      Batterie: "5 000 mAh, charge 67 W",
      Connecteur: "USB-C",
      "Appareil photo": "64 Mpx stabilisé, 8 Mpx ultra grand-angle et 2 Mpx macro",
    },
  },
  "Google|Pixel 6": {
    blurb: "Le premier Pixel à puce Google Tensor.",
    specs: {
      Puce: "Google Tensor",
      Écran: "6,4 pouces OLED, 90 Hz",
      Réseau: "5G",
      Batterie: "4 614 mAh",
      Connecteur: "USB-C",
      "Appareil photo": "50 Mpx et 12 Mpx ultra grand-angle",
    },
  },
  "Google|Pixel 6 Pro": {
    blurb: "La version Pro du Pixel 6, avec téléobjectif.",
    specs: {
      Puce: "Google Tensor",
      Écran: "6,7 pouces LTPO OLED, 120 Hz",
      Réseau: "5G",
      Batterie: "5 003 mAh",
      Connecteur: "USB-C",
      "Appareil photo": "Triple capteur, 50 Mpx principal et téléobjectif",
    },
  },
  "Google|Pixel 6a": {
    blurb: "Le Pixel compact et abordable.",
    specs: {
      Puce: "Google Tensor",
      Écran: "6,1 pouces OLED, 60 Hz",
      Réseau: "5G",
      Batterie: "4 410 mAh",
      Connecteur: "USB-C",
      "Appareil photo": "12,2 Mpx et 12 Mpx ultra grand-angle",
    },
  },
  "Google|Pixel 7": {
    blurb: "La photo Pixel avec Tensor G2.",
    specs: {
      Puce: "Google Tensor G2",
      Écran: "6,3 pouces OLED, 90 Hz",
      Réseau: "5G",
      Batterie: "4 355 mAh",
      Connecteur: "USB-C",
      "Appareil photo": "50 Mpx et 12 Mpx ultra grand-angle",
    },
  },
  "Google|Pixel 7a": {
    blurb: "L'essentiel du Pixel 7 à petit prix.",
    specs: {
      Puce: "Google Tensor G2",
      Écran: "6,1 pouces OLED, 90 Hz",
      Réseau: "5G",
      Batterie: "4 385 mAh",
      Connecteur: "USB-C",
      "Appareil photo": "64 Mpx et 13 Mpx ultra grand-angle",
    },
  },
  "Google|Pixel 8": {
    blurb: "Compact, fluide et très bon en photo.",
    specs: {
      Puce: "Google Tensor G3",
      Écran: "6,2 pouces OLED, 120 Hz",
      Réseau: "5G",
      Batterie: "4 575 mAh",
      Connecteur: "USB-C",
      "Appareil photo": "50 Mpx et 12 Mpx ultra grand-angle",
    },
  },
  "Google|Pixel 8 Pro": {
    blurb: "Le grand Pixel 8, avec téléobjectif.",
    specs: {
      Puce: "Google Tensor G3",
      Écran: "6,7 pouces LTPO OLED, 120 Hz",
      Réseau: "5G",
      Batterie: "5 050 mAh",
      Connecteur: "USB-C",
      "Appareil photo": "Triple capteur, 50 Mpx principal et téléobjectif",
    },
  },
  "Google|Pixel 8a": {
    blurb: "Le Pixel 8 en version abordable.",
    specs: {
      Puce: "Google Tensor G3",
      Écran: "6,1 pouces OLED, 120 Hz",
      Réseau: "5G",
      Batterie: "4 492 mAh",
      Connecteur: "USB-C",
      "Appareil photo": "64 Mpx et 13 Mpx ultra grand-angle",
    },
  },
  "Google|Pixel 9": {
    blurb: "Nouveau design et puce Tensor G4.",
    specs: {
      Puce: "Google Tensor G4",
      Écran: "6,3 pouces OLED, 120 Hz",
      Réseau: "5G",
      Batterie: "4 700 mAh",
      Connecteur: "USB-C",
      "Appareil photo": "50 Mpx et 48 Mpx ultra grand-angle",
    },
  },
  "Google|Pixel 9 Pro": {
    blurb: "Le Pro au format compact.",
    specs: {
      Puce: "Google Tensor G4",
      Écran: "6,3 pouces LTPO OLED, 120 Hz",
      Réseau: "5G",
      Batterie: "4 700 mAh",
      Connecteur: "USB-C",
      "Appareil photo": "Triple capteur, 50 Mpx principal et téléobjectif",
    },
  },
  "Google|Pixel 9 Pro XL": {
    blurb: "Le plus grand des Pixel 9.",
    specs: {
      Puce: "Google Tensor G4",
      Écran: "6,8 pouces LTPO OLED, 120 Hz",
      Réseau: "5G",
      Batterie: "5 060 mAh",
      Connecteur: "USB-C",
      "Appareil photo": "Triple capteur, 50 Mpx principal et téléobjectif",
    },
  },
  "Google|Pixel 9a": {
    blurb: "Grande batterie et prix contenu.",
    specs: {
      Puce: "Google Tensor G4",
      Écran: "6,3 pouces OLED, 120 Hz",
      Réseau: "5G",
      Batterie: "5 100 mAh",
      Connecteur: "USB-C",
      "Appareil photo": "48 Mpx et 13 Mpx ultra grand-angle",
    },
  },
  "Google|Pixel 10": {
    blurb: "Le Pixel de base gagne un téléobjectif.",
    specs: {
      Puce: "Google Tensor G5",
      Écran: "6,3 pouces OLED, 120 Hz",
      Réseau: "5G",
      Batterie: "4 970 mAh",
      Connecteur: "USB-C",
      "Appareil photo": "Triple capteur, 48 Mpx principal et téléobjectif",
    },
  },
  "Google|Pixel 10 Pro": {
    blurb: "Le haut de gamme compact de Google.",
    specs: {
      Puce: "Google Tensor G5",
      Écran: "6,3 pouces LTPO OLED, 120 Hz",
      Réseau: "5G",
      Batterie: "4 870 mAh",
      Connecteur: "USB-C",
      "Appareil photo": "Triple capteur, 50 Mpx principal et téléobjectif",
    },
  },
  "Google|Pixel 10 Pro XL": {
    blurb: "Le plus grand et le plus complet des Pixel 10.",
    specs: {
      Puce: "Google Tensor G5",
      Écran: "6,8 pouces LTPO OLED, 120 Hz",
      Réseau: "5G",
      Batterie: "5 200 mAh",
      Connecteur: "USB-C",
      "Appareil photo": "Triple capteur, 50 Mpx principal et téléobjectif",
    },
  },
  "Oppo|Reno12 F": {
    blurb: "Le Reno12 le plus abordable.",
    specs: {
      Puce: "MediaTek Dimensity 6300",
      Écran: "6,67 pouces AMOLED, 120 Hz",
      Réseau: "5G",
      Batterie: "5 000 mAh, charge 45 W",
      Connecteur: "USB-C",
      "Appareil photo": "50 Mpx, 8 Mpx ultra grand-angle et 2 Mpx macro",
    },
  },
  "Oppo|Reno12": {
    blurb: "Fin, fluide, et la charge 80 W.",
    specs: {
      Puce: "MediaTek Dimensity 7300-Energy",
      Écran: "6,7 pouces AMOLED, 120 Hz",
      Réseau: "5G",
      Batterie: "5 000 mAh, charge 80 W",
      Connecteur: "USB-C",
      "Appareil photo": "50 Mpx, 8 Mpx ultra grand-angle et 2 Mpx macro",
    },
  },
  "Oppo|Reno12 Pro": {
    blurb: "La version Pro du Reno12, avec téléobjectif.",
    specs: {
      Puce: "MediaTek Dimensity 7300-Energy",
      Écran: "6,7 pouces AMOLED, 120 Hz",
      Réseau: "5G",
      Batterie: "5 000 mAh, charge 80 W",
      Connecteur: "USB-C",
      "Appareil photo": "50 Mpx, téléobjectif 50 Mpx et 8 Mpx ultra grand-angle",
    },
  },
  "Oppo|Reno13 F": {
    blurb: "Grande batterie et résistance à l'eau.",
    specs: {
      Puce: "Snapdragon 6 Gen 1",
      Écran: "6,67 pouces AMOLED, 120 Hz",
      Réseau: "5G",
      Batterie: "5 800 mAh, charge 45 W",
      Connecteur: "USB-C",
      "Appareil photo": "50 Mpx, 8 Mpx ultra grand-angle et 2 Mpx macro",
    },
  },
  "Oppo|Reno13": {
    blurb: "Compact et rapide.",
    specs: {
      Puce: "MediaTek Dimensity 8350",
      Écran: "6,59 pouces AMOLED, 120 Hz",
      Réseau: "5G",
      Batterie: "5 600 mAh, charge 80 W",
      Connecteur: "USB-C",
      "Appareil photo": "50 Mpx, téléobjectif 50 Mpx et 8 Mpx ultra grand-angle",
    },
  },
  "Oppo|Reno13 Pro": {
    blurb: "Le grand écran de la série Reno13.",
    specs: {
      Puce: "MediaTek Dimensity 8350",
      Écran: "6,83 pouces AMOLED 1.5K, 120 Hz",
      Réseau: "5G",
      Batterie: "5 800 mAh, charge 80 W",
      Connecteur: "USB-C",
      "Appareil photo": "50 Mpx, téléobjectif 50 Mpx et 8 Mpx ultra grand-angle",
    },
  },
  "Oppo|Reno14 F": {
    blurb: "Une très grosse batterie à prix doux.",
    specs: {
      Puce: "Snapdragon 6 Gen 1",
      Écran: "6,57 pouces AMOLED, 120 Hz",
      Réseau: "5G",
      Batterie: "6 000 mAh, charge 45 W",
      Connecteur: "USB-C",
      "Appareil photo": "50 Mpx, 8 Mpx ultra grand-angle et 2 Mpx macro",
    },
  },
  "Oppo|Reno14": {
    blurb: "Le Reno14, avec téléobjectif 3,5x.",
    specs: {
      Puce: "MediaTek Dimensity 8350",
      Écran: "6,59 pouces AMOLED, 120 Hz",
      Réseau: "5G",
      Batterie: "6 000 mAh, charge 80 W",
      Connecteur: "USB-C",
      "Appareil photo": "50 Mpx, téléobjectif 50 Mpx et 8 Mpx ultra grand-angle",
    },
  },
  "Oppo|Reno14 Pro": {
    blurb: "Le plus complet des Reno14.",
    specs: {
      Puce: "MediaTek Dimensity 8450",
      Écran: "6,83 pouces AMOLED 1.5K, 120 Hz",
      Réseau: "5G",
      Batterie: "6 200 mAh, charge 80 W",
      Connecteur: "USB-C",
      "Appareil photo": "Trois capteurs de 50 Mpx, dont un téléobjectif",
    },
  },
  "Oppo|Find X8": {
    blurb: "Le haut de gamme compact d'Oppo.",
    specs: {
      Puce: "MediaTek Dimensity 9400",
      Écran: "6,59 pouces AMOLED, 120 Hz",
      Réseau: "5G",
      Batterie: "5 630 mAh, charge 80 W",
      Connecteur: "USB-C",
      "Appareil photo": "Trois capteurs Hasselblad de 50 Mpx",
    },
  },
  "Oppo|Find X8 Pro": {
    blurb: "Le Oppo le plus poussé en photo.",
    specs: {
      Puce: "MediaTek Dimensity 9400",
      Écran: "6,78 pouces AMOLED, 120 Hz",
      Réseau: "5G",
      Batterie: "5 910 mAh, charge 80 W",
      Connecteur: "USB-C",
      "Appareil photo": "Quatre capteurs Hasselblad de 50 Mpx",
    },
  },
  "OnePlus|OnePlus 12": {
    blurb: "Le haut de gamme OnePlus de 2024.",
    specs: {
      Puce: "Snapdragon 8 Gen 3",
      Écran: "6,82 pouces LTPO AMOLED, 120 Hz",
      Réseau: "5G",
      Batterie: "5 400 mAh, charge 100 W",
      Connecteur: "USB-C",
      "Appareil photo": "50 Mpx, téléobjectif 64 Mpx et 48 Mpx ultra grand-angle",
    },
  },
  "OnePlus|OnePlus 12R": {
    blurb: "La puissance et l'autonomie à prix contenu.",
    specs: {
      Puce: "Snapdragon 8 Gen 2",
      Écran: "6,78 pouces LTPO AMOLED, 120 Hz",
      Réseau: "5G",
      Batterie: "5 500 mAh, charge 100 W",
      Connecteur: "USB-C",
      "Appareil photo": "50 Mpx, 8 Mpx ultra grand-angle et 2 Mpx macro",
    },
  },
  "OnePlus|OnePlus 13": {
    blurb: "Le OnePlus le plus complet.",
    specs: {
      Puce: "Snapdragon 8 Elite",
      Écran: "6,82 pouces LTPO AMOLED, 120 Hz",
      Réseau: "5G",
      Batterie: "6 000 mAh, charge 100 W",
      Connecteur: "USB-C",
      "Appareil photo": "Trois capteurs de 50 Mpx, dont un téléobjectif",
    },
  },
  "OnePlus|OnePlus 13R": {
    blurb: "Grande batterie et grande puissance.",
    specs: {
      Puce: "Snapdragon 8 Gen 3",
      Écran: "6,78 pouces LTPO AMOLED, 120 Hz",
      Réseau: "5G",
      Batterie: "6 000 mAh, charge 80 W",
      Connecteur: "USB-C",
      "Appareil photo": "50 Mpx, téléobjectif 50 Mpx et 8 Mpx ultra grand-angle",
    },
  },
  "OnePlus|OnePlus Nord 4": {
    blurb: "Un Nord au dos en métal.",
    specs: {
      Puce: "Snapdragon 7+ Gen 3",
      Écran: "6,74 pouces AMOLED, 120 Hz",
      Réseau: "5G",
      Batterie: "5 500 mAh, charge 100 W",
      Connecteur: "USB-C",
      "Appareil photo": "50 Mpx et 8 Mpx ultra grand-angle",
    },
  },
  "OnePlus|OnePlus Nord 5": {
    blurb: "Un Nord taillé pour le jeu.",
    specs: {
      Puce: "Snapdragon 8s Gen 3",
      Écran: "6,83 pouces AMOLED, 144 Hz",
      Réseau: "5G",
      Batterie: "5 200 mAh, charge 80 W",
      Connecteur: "USB-C",
      "Appareil photo": "50 Mpx et 8 Mpx ultra grand-angle",
    },
  },
  "OnePlus|OnePlus Nord CE5": {
    blurb: "Le Nord le plus abordable.",
    specs: {
      Puce: "MediaTek Dimensity 8350",
      Écran: "6,77 pouces AMOLED, 120 Hz",
      Réseau: "5G",
      Batterie: "5 200 mAh, charge 80 W",
      Connecteur: "USB-C",
      "Appareil photo": "50 Mpx et 8 Mpx ultra grand-angle",
    },
  },
  "Samsung|Galaxy S20": {
    blurb: "Le format compact de la série S20.",
    specs: {
      Puce: "Exynos 990",
      Écran: "6,2 pouces AMOLED, 120 Hz",
      Réseau: "4G ou 5G selon la version",
      Batterie: "4 000 mAh, charge 25 W",
      Connecteur: "USB-C",
      "Appareil photo": "12 Mpx, téléobjectif 64 Mpx et 12 Mpx ultra grand-angle",
    },
  },
  "Samsung|Galaxy S20+": {
    blurb: "Plus grand écran et plus grosse batterie que le S20.",
    specs: {
      Puce: "Exynos 990",
      Écran: "6,7 pouces AMOLED, 120 Hz",
      Réseau: "4G ou 5G selon la version",
      Batterie: "4 500 mAh, charge 25 W",
      Connecteur: "USB-C",
      "Appareil photo": "12 Mpx, téléobjectif 64 Mpx et 12 Mpx ultra grand-angle",
    },
  },
  "Samsung|Galaxy S20 Ultra": {
    blurb: "Le plus grand des S20, au capteur de 108 Mpx.",
    specs: {
      Puce: "Exynos 990",
      Écran: "6,9 pouces AMOLED, 120 Hz",
      Réseau: "5G",
      Batterie: "5 000 mAh, charge 45 W",
      Connecteur: "USB-C",
      "Appareil photo": "108 Mpx, téléobjectif 48 Mpx et 12 Mpx ultra grand-angle",
    },
  },
  "Samsung|Galaxy S20 FE": {
    blurb: "L'essentiel des S20, en six couleurs.",
    specs: {
      Puce: "Exynos 990 ou Snapdragon 865 selon la version",
      Écran: "6,5 pouces AMOLED, 120 Hz",
      Réseau: "4G ou 5G selon la version",
      Batterie: "4 500 mAh, charge 25 W",
      Connecteur: "USB-C",
      "Appareil photo": "12 Mpx, 12 Mpx ultra grand-angle et téléobjectif 8 Mpx",
    },
  },
  "Samsung|Galaxy Z Flip5": {
    blurb: "Le pliant compact au grand écran extérieur.",
    specs: {
      Puce: "Snapdragon 8 Gen 2",
      Écran: "6,7 pouces pliant AMOLED, 120 Hz",
      Réseau: "5G",
      Batterie: "3 700 mAh, charge 25 W",
      Connecteur: "USB-C",
      "Appareil photo": "12 Mpx et 12 Mpx ultra grand-angle",
    },
  },
  "Samsung|Galaxy Z Flip6": {
    blurb: "Un Flip au capteur principal de 50 Mpx.",
    specs: {
      Puce: "Snapdragon 8 Gen 3",
      Écran: "6,7 pouces pliant AMOLED, 120 Hz",
      Réseau: "5G",
      Batterie: "4 000 mAh, charge 25 W",
      Connecteur: "USB-C",
      "Appareil photo": "50 Mpx et 12 Mpx ultra grand-angle",
    },
  },
  "Samsung|Galaxy Z Flip7": {
    blurb: "Le Flip au plus grand écran.",
    specs: {
      Puce: "Exynos 2500",
      Écran: "6,9 pouces pliant AMOLED, 120 Hz",
      Réseau: "5G",
      Batterie: "4 300 mAh, charge 25 W",
      Connecteur: "USB-C",
      "Appareil photo": "50 Mpx et 12 Mpx ultra grand-angle",
    },
  },
  "Samsung|Galaxy Z Fold5": {
    blurb: "Le téléphone qui s'ouvre en tablette.",
    specs: {
      Puce: "Snapdragon 8 Gen 2",
      Écran: "7,6 pouces pliant AMOLED, 120 Hz",
      Réseau: "5G",
      Batterie: "4 400 mAh, charge 25 W",
      Connecteur: "USB-C",
      "Appareil photo": "50 Mpx, téléobjectif 10 Mpx et 12 Mpx ultra grand-angle",
    },
  },
  "Samsung|Galaxy Z Fold6": {
    blurb: "Plus fin et plus léger que le Fold5.",
    specs: {
      Puce: "Snapdragon 8 Gen 3",
      Écran: "7,6 pouces pliant AMOLED, 120 Hz",
      Réseau: "5G",
      Batterie: "4 400 mAh, charge 25 W",
      Connecteur: "USB-C",
      "Appareil photo": "50 Mpx, téléobjectif 10 Mpx et 12 Mpx ultra grand-angle",
    },
  },
  "Samsung|Galaxy Z Fold7": {
    blurb: "Très fin, grand écran et capteur de 200 Mpx.",
    specs: {
      Puce: "Snapdragon 8 Elite",
      Écran: "8 pouces pliant AMOLED, 120 Hz",
      Réseau: "5G",
      Batterie: "4 400 mAh, charge 25 W",
      Connecteur: "USB-C",
      "Appareil photo": "200 Mpx, téléobjectif 10 Mpx et 12 Mpx ultra grand-angle",
    },
  },
  "Google|Pixel 7 Pro": {
    blurb: "Le grand Pixel 7, avec téléobjectif.",
    specs: {
      Puce: "Google Tensor G2",
      Écran: "6,7 pouces LTPO OLED, 120 Hz",
      Réseau: "5G",
      Batterie: "5 000 mAh",
      Connecteur: "USB-C",
      "Appareil photo": "50 Mpx, téléobjectif 48 Mpx et 12 Mpx ultra grand-angle",
    },
  },
  "Samsung|Galaxy S26 FE": {
    blurb: "La version accessible de la série S26.",
    specs: {
      "Puce": "Exynos 2500",
      "Écran": "6,7 pouces AMOLED, 120 Hz",
      "Réseau": "5G",
      "Batterie": "4 900 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Samsung|Galaxy Z Fold8": {
    blurb: "Le pliant au format large.",
    specs: {
      "Puce": "Snapdragon 8 Elite Gen 5",
      "Écran": "7,6 pouces pliant AMOLED, 120 Hz",
      "Réseau": "5G",
      "Connecteur": "USB-C",
      "Appareil photo": "50 Mpx et 50 Mpx ultra grand-angle",
    },
  },
  "Samsung|Galaxy Z Fold8 Ultra": {
    blurb: "Le pliant le plus complet de Samsung.",
    specs: {
      "Puce": "Snapdragon 8 Elite Gen 5",
      "Écran": "8 pouces pliant AMOLED, 120 Hz",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Samsung|Galaxy Z Flip8": {
    blurb: "Le pliant compact de 2026.",
    specs: {
      "Écran": "6,7 pouces pliant AMOLED, 120 Hz",
      "Réseau": "5G",
      "Batterie": "4 300 mAh",
      "Connecteur": "USB-C",
      "Appareil photo": "50 Mpx et 12 Mpx ultra grand-angle",
    },
  },
  "Samsung|Galaxy A57": {
    blurb: "Le haut de la gamme A, avec six ans de mises à jour.",
    specs: {
      "Puce": "Exynos 1680",
      "Écran": "6,7 pouces AMOLED, 120 Hz",
      "Réseau": "5G",
      "Batterie": "5 000 mAh, charge 45 W",
      "Connecteur": "USB-C",
      "Appareil photo": "50 Mpx, 12 Mpx ultra grand-angle et 5 Mpx macro",
    },
  },
  "Samsung|Galaxy A37": {
    blurb: "Un milieu de gamme complet.",
    specs: {
      "Puce": "Exynos 1480",
      "Écran": "6,7 pouces AMOLED, 120 Hz",
      "Réseau": "5G",
      "Batterie": "5 000 mAh, charge 45 W",
      "Connecteur": "USB-C",
      "Appareil photo": "50 Mpx, 8 Mpx ultra grand-angle et 5 Mpx macro",
    },
  },
  "Samsung|Galaxy A27": {
    blurb: "Un écran AMOLED fluide à prix raisonnable.",
    specs: {
      "Puce": "Snapdragon 6 Gen 3",
      "Écran": "6,7 pouces AMOLED, 120 Hz",
      "Réseau": "5G",
      "Batterie": "5 000 mAh, charge 25 W",
      "Connecteur": "USB-C",
    },
  },
  "Samsung|Galaxy A17": {
    blurb: "L'entrée de gamme à l'écran AMOLED.",
    specs: {
      "Puce": "Helio G99 ou Exynos 1330 selon la version",
      "Écran": "6,7 pouces AMOLED, 90 Hz",
      "Réseau": "4G ou 5G selon la version",
      "Batterie": "5 000 mAh, charge 25 W",
      "Connecteur": "USB-C",
    },
  },
  "Samsung|Galaxy A07": {
    blurb: "Le Galaxy le plus abordable de la gamme.",
    specs: {
      "Écran": "6,7 pouces",
      "Réseau": "4G ou 5G selon la version",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Find X9": {
    blurb: "Le haut de gamme compact d'Oppo.",
    specs: {
      "Puce": "Dimensity 9500",
      "Écran": "6,59 pouces AMOLED, 120 Hz",
      "Réseau": "5G",
      "Batterie": "7 025 mAh, charge 80 W",
      "Connecteur": "USB-C",
      "Appareil photo": "Trois capteurs de 50 Mpx dont un téléobjectif",
    },
  },
  "Oppo|Find X9 Pro": {
    blurb: "Grand écran et grosse batterie.",
    specs: {
      "Puce": "Dimensity 9500",
      "Écran": "6,78 pouces AMOLED, 120 Hz",
      "Réseau": "5G",
      "Batterie": "7 500 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Find X9s": {
    blurb: "Un Find X9 à écran plat.",
    specs: {
      "Puce": "Dimensity 9500s",
      "Écran": "6,59 pouces AMOLED plat",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Find X9 Ultra": {
    blurb: "Le Find le plus poussé en photo.",
    specs: {
      "Puce": "Snapdragon 8 Elite Gen 5",
      "Écran": "6,82 pouces AMOLED, 144 Hz",
      "Réseau": "5G",
      "Batterie": "7 050 mAh",
      "Connecteur": "USB-C",
      "Appareil photo": "200 Mpx, téléobjectifs 200 et 50 Mpx et 50 Mpx ultra grand-angle",
    },
  },
  "Huawei|Mate 80": {
    blurb: "Le Mate de base de 2025.",
    specs: {
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Huawei|Mate 80 Pro": {
    blurb: "Le Mate 80 à la batterie de 5 750 mAh.",
    specs: {
      "Réseau": "5G",
      "Batterie": "5 750 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Huawei|Mate 80 Pro Max": {
    blurb: "Le plus grand des Mate 80.",
    specs: {
      "Puce": "Kirin 9030 Pro",
      "Écran": "6,9 pouces OLED LTPO, 120 Hz",
      "Réseau": "5G",
      "Batterie": "6 000 mAh, charge 100 W",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Reno3": {
    blurb: "Un Reno fin, pensé pour la photo.",
    specs: {
      "Écran": "6,4 pouces AMOLED",
      "Réseau": "4G",
      "Batterie": "4 025 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Reno3 Pro": {
    blurb: "La version Pro du Reno3.",
    specs: {
      "Écran": "6,4 pouces AMOLED",
      "Batterie": "4 025 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Reno4": {
    blurb: "Design soigné et charge rapide.",
    specs: {
      "Puce": "Snapdragon 720G",
      "Écran": "6,4 pouces AMOLED",
      "Réseau": "4G",
      "Batterie": "4 015 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Reno4 Pro": {
    blurb: "Écran incurvé et fluide.",
    specs: {
      "Puce": "Snapdragon 720G",
      "Écran": "6,5 pouces AMOLED, 90 Hz",
      "Réseau": "4G",
      "Batterie": "4 000 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Reno5": {
    blurb: "Le Reno au dos scintillant.",
    specs: {
      "Puce": "Snapdragon 720G",
      "Écran": "6,4 pouces AMOLED, 90 Hz",
      "Réseau": "4G",
      "Batterie": "4 310 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Reno5 Pro 5G": {
    blurb: "Fin, en 5G, à écran incurvé.",
    specs: {
      "Puce": "Dimensity 1000+",
      "Écran": "6,55 pouces AMOLED, 90 Hz",
      "Réseau": "5G",
      "Batterie": "4 350 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Reno5 Lite": {
    blurb: "La version accessible du Reno5.",
    specs: {
      "Réseau": "4G",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Reno6": {
    blurb: "Bords plats et portraits soignés.",
    specs: {
      "Puce": "Dimensity 900",
      "Écran": "6,4 pouces AMOLED, 90 Hz",
      "Réseau": "5G",
      "Batterie": "4 300 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Reno6 Pro": {
    blurb: "Le Reno6 à grand écran incurvé.",
    specs: {
      "Écran": "6,55 pouces AMOLED, 90 Hz",
      "Réseau": "5G",
      "Batterie": "4 500 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Reno7": {
    blurb: "Un dos texturé au toucher agréable.",
    specs: {
      "Puce": "Snapdragon 680",
      "Écran": "6,4 pouces AMOLED, 90 Hz",
      "Réseau": "4G",
      "Batterie": "4 500 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Reno7 5G": {
    blurb: "Le Reno7 en 5G.",
    specs: {
      "Puce": "Dimensity 900",
      "Écran": "6,4 pouces AMOLED, 90 Hz",
      "Réseau": "5G",
      "Batterie": "4 500 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Reno7 Z 5G": {
    blurb: "Un Reno7 léger en 5G.",
    specs: {
      "Puce": "Snapdragon 695",
      "Écran": "6,43 pouces AMOLED",
      "Réseau": "5G",
      "Batterie": "4 500 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Reno8": {
    blurb: "Charge rapide et portraits de nuit.",
    specs: {
      "Puce": "Dimensity 1300",
      "Écran": "6,4 pouces AMOLED, 90 Hz",
      "Réseau": "5G",
      "Batterie": "4 500 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Reno8 Pro": {
    blurb: "Grand écran fluide et puce puissante.",
    specs: {
      "Puce": "Dimensity 8100-Max",
      "Écran": "6,7 pouces AMOLED, 120 Hz",
      "Réseau": "5G",
      "Batterie": "4 500 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Reno8 T": {
    blurb: "Un Reno abordable à écran AMOLED.",
    specs: {
      "Puce": "Helio G99",
      "Écran": "6,43 pouces AMOLED, 90 Hz",
      "Réseau": "4G",
      "Batterie": "5 000 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Reno8 T 5G": {
    blurb: "Le Reno8 T en 5G, à écran incurvé.",
    specs: {
      "Puce": "Snapdragon 695",
      "Écran": "6,7 pouces AMOLED, 120 Hz",
      "Réseau": "5G",
      "Batterie": "4 800 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Reno10": {
    blurb: "Un téléobjectif pour les portraits.",
    specs: {
      "Puce": "Dimensity 7050",
      "Écran": "6,7 pouces AMOLED, 120 Hz",
      "Réseau": "5G",
      "Batterie": "5 000 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Reno10 Pro": {
    blurb: "Le Reno10 plus puissant.",
    specs: {
      "Puce": "Snapdragon 778G",
      "Écran": "6,7 pouces AMOLED, 120 Hz",
      "Réseau": "5G",
      "Batterie": "4 600 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Reno10 Pro+": {
    blurb: "Le plus complet des Reno10.",
    specs: {
      "Puce": "Snapdragon 8+ Gen 1",
      "Écran": "6,74 pouces AMOLED, 120 Hz",
      "Réseau": "5G",
      "Batterie": "4 700 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Reno11 F": {
    blurb: "L'entrée de la série Reno11.",
    specs: {
      "Puce": "Dimensity 7050",
      "Écran": "6,7 pouces AMOLED, 120 Hz",
      "Réseau": "5G",
      "Batterie": "5 000 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Reno11": {
    blurb: "Portraits et grand écran fluide.",
    specs: {
      "Puce": "Dimensity 7050",
      "Écran": "6,7 pouces AMOLED, 120 Hz",
      "Réseau": "5G",
      "Batterie": "5 000 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Reno11 Pro": {
    blurb: "La version la plus puissante du Reno11.",
    specs: {
      "Puce": "Dimensity 8200",
      "Écran": "6,7 pouces AMOLED, 120 Hz",
      "Réseau": "5G",
      "Batterie": "4 600 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Reno15 F": {
    blurb: "L'entrée de la série Reno15.",
    specs: {
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Reno15": {
    blurb: "Le Reno de début 2026.",
    specs: {
      "Puce": "Snapdragon 7 Gen 4",
      "Réseau": "5G",
      "Batterie": "6 500 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Reno15 Pro": {
    blurb: "Le Reno15 haut de gamme.",
    specs: {
      "Puce": "Dimensity 8450",
      "Réseau": "5G",
      "Batterie": "6 200 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Reno16 F": {
    blurb: "Une très grosse batterie.",
    specs: {
      "Puce": "Dimensity 7300 Energy",
      "Écran": "6,57 pouces AMOLED, 120 Hz",
      "Réseau": "5G",
      "Batterie": "7 000 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Reno16": {
    blurb: "Le Reno de mi-2026.",
    specs: {
      "Puce": "Snapdragon 7 Gen 4",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Oppo|Reno16 Pro": {
    blurb: "Le Reno16 à écran 144 Hz.",
    specs: {
      "Puce": "Dimensity 8550 Super",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Huawei|P40 lite": {
    blurb: "La version accessible de la série P40.",
    specs: {
      "Puce": "Kirin 810",
      "Réseau": "4G",
      "Batterie": "4 200 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Huawei|P40": {
    blurb: "Le P40 compact, orienté photo.",
    specs: {
      "Puce": "Kirin 990 5G",
      "Écran": "6,1 pouces OLED, 90 Hz",
      "Réseau": "5G",
      "Batterie": "3 800 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Huawei|P40 Pro": {
    blurb: "Écran incurvé et quatre capteurs.",
    specs: {
      "Puce": "Kirin 990 5G",
      "Écran": "6,58 pouces OLED, 90 Hz",
      "Réseau": "5G",
      "Batterie": "4 200 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Huawei|P40 Pro+": {
    blurb: "Le P40 en céramique.",
    specs: {
      "Puce": "Kirin 990 5G",
      "Écran": "6,58 pouces OLED, 90 Hz",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Huawei|P50": {
    blurb: "Le P50 au double module photo.",
    specs: {
      "Écran": "6,5 pouces OLED, 90 Hz",
      "Réseau": "4G",
      "Batterie": "4 100 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Huawei|P50 Pro": {
    blurb: "Le P50 à écran incurvé 120 Hz.",
    specs: {
      "Écran": "6,6 pouces OLED, 120 Hz",
      "Réseau": "4G",
      "Batterie": "4 360 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Huawei|P60": {
    blurb: "Le P60, fin et soigné en photo.",
    specs: {
      "Puce": "Snapdragon 8+ Gen 1",
      "Écran": "6,67 pouces OLED, 120 Hz",
      "Réseau": "4G",
      "Batterie": "4 815 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Huawei|Mate 40 Pro": {
    blurb: "Le Mate à l'écran en cascade.",
    specs: {
      "Puce": "Kirin 9000",
      "Écran": "6,76 pouces OLED, 90 Hz",
      "Réseau": "5G",
      "Batterie": "4 400 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Huawei|Mate 50": {
    blurb: "Le Mate au module photo circulaire.",
    specs: {
      "Puce": "Snapdragon 8+ Gen 1",
      "Écran": "6,7 pouces OLED, 90 Hz",
      "Réseau": "4G",
      "Batterie": "4 460 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Huawei|Mate 50 Pro": {
    blurb: "Grand écran et ouverture variable.",
    specs: {
      "Puce": "Snapdragon 8+ Gen 1",
      "Écran": "6,74 pouces OLED, 120 Hz",
      "Réseau": "4G",
      "Batterie": "4 700 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Huawei|Mate 60": {
    blurb: "Le Mate de 2023.",
    specs: {
      "Puce": "Kirin 9000S",
      "Écran": "6,69 pouces OLED, 120 Hz",
      "Batterie": "4 750 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Huawei|Mate 60 Pro": {
    blurb: "Le Mate 60 à grand écran incurvé.",
    specs: {
      "Puce": "Kirin 9000S",
      "Écran": "6,82 pouces OLED, 120 Hz",
      "Batterie": "5 000 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Huawei|Mate 70": {
    blurb: "Le Mate de fin 2024.",
    specs: {
      "Écran": "6,7 pouces OLED, 120 Hz",
      "Batterie": "5 300 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Huawei|Mate 70 Pro": {
    blurb: "Grand écran et grosse batterie.",
    specs: {
      "Écran": "6,9 pouces OLED, 120 Hz",
      "Batterie": "5 500 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Huawei|Pura 70": {
    blurb: "Le premier de la série Pura.",
    specs: {
      "Puce": "Kirin 9010",
      "Écran": "6,6 pouces OLED, 120 Hz",
      "Batterie": "4 900 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Huawei|Pura 70 Pro": {
    blurb: "Un Pura 70 plus poussé en photo.",
    specs: {
      "Puce": "Kirin 9010",
      "Écran": "6,8 pouces OLED, 120 Hz",
      "Batterie": "5 050 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Huawei|Pura 70 Ultra": {
    blurb: "Le Pura 70 au capteur rétractable.",
    specs: {
      "Puce": "Kirin 9010",
      "Écran": "6,8 pouces OLED, 120 Hz",
      "Batterie": "5 200 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Huawei|Pura 80": {
    blurb: "Le Pura de 2025.",
    specs: {
      "Écran": "6,6 pouces OLED, 120 Hz",
      "Batterie": "5 170 mAh",
      "Connecteur": "USB-C",
    },
  },
  "Huawei|Pura 80 Pro": {
    blurb: "Le Pura 80 à finition vernie.",
    specs: {
      "Écran": "6,8 pouces OLED, 120 Hz",
      "Connecteur": "USB-C",
    },
  },
  "Huawei|Pura 80 Ultra": {
    blurb: "Le Pura le plus poussé en photo.",
    specs: {
      "Écran": "6,8 pouces OLED, 120 Hz",
      "Connecteur": "USB-C",
    },
  },
  "Honor|Honor 50": {
    blurb: "Le Honor de la série à numéros, sorti en 2021.",
    specs: {
      "Puce": "Snapdragon 778G",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Honor|Honor 50 Lite": {
    blurb: "Le Honor de la série à numéros, sorti en 2021.",
    specs: {
      "Puce": "Snapdragon 662",
      "Réseau": "4G",
      "Connecteur": "USB-C",
    },
  },
  "Honor|Honor 70": {
    blurb: "Le Honor de la série à numéros, sorti en 2022.",
    specs: {
      "Puce": "Snapdragon 778G+",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Honor|Honor 90": {
    blurb: "Le Honor de la série à numéros, sorti en 2023.",
    specs: {
      "Puce": "Snapdragon 7 Gen 1",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Honor|Honor 90 Lite": {
    blurb: "Le Honor de la série à numéros, sorti en 2023.",
    specs: {
      "Puce": "Dimensity 6020",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Honor|Honor 200 Pro": {
    blurb: "Le Honor de la série à numéros, sorti en 2024.",
    specs: {
      "Puce": "Snapdragon 8s Gen 3",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Honor|Honor 200 Lite": {
    blurb: "Le Honor de la série à numéros, sorti en 2024.",
    specs: {
      "Puce": "Dimensity 6080",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Honor|Honor 400": {
    blurb: "Le Honor de la série à numéros, sorti en 2025.",
    specs: {
      "Puce": "Snapdragon 7 Gen 3",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Honor|Honor 400 Pro": {
    blurb: "Le Honor de la série à numéros, sorti en 2025.",
    specs: {
      "Puce": "Snapdragon 8 Gen 3",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Honor|Honor 400 Lite": {
    blurb: "Le Honor de la série à numéros, sorti en 2025.",
    specs: {
      "Puce": "Dimensity 7025-Ultra",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Honor|Honor 600": {
    blurb: "Le Honor de la série à numéros, sorti en 2026.",
    specs: {
      "Puce": "Snapdragon 7 Gen 4",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Honor|Honor 600 Pro": {
    blurb: "Le Honor de la série à numéros, sorti en 2026.",
    specs: {
      "Puce": "Snapdragon 8 Elite",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Honor|Honor 600 Lite": {
    blurb: "Le Honor de la série à numéros, sorti en 2026.",
    specs: {
      "Puce": "Dimensity 7100 Elite",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Honor|Magic3": {
    blurb: "Le Honor de la gamme Magic, sorti en 2021.",
    specs: {
      "Puce": "Snapdragon 888",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Honor|Magic3 Pro": {
    blurb: "Le Honor de la gamme Magic, sorti en 2021.",
    specs: {
      "Puce": "Snapdragon 888+",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Honor|Magic4 Pro": {
    blurb: "Le Honor de la gamme Magic, sorti en 2022.",
    specs: {
      "Puce": "Snapdragon 8 Gen 1",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Honor|Magic4 Lite": {
    blurb: "Le Honor de la gamme Magic, sorti en 2022.",
    specs: {
      "Puce": "Snapdragon 695",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Honor|Magic5 Pro": {
    blurb: "Le Honor de la gamme Magic, sorti en 2023.",
    specs: {
      "Puce": "Snapdragon 8 Gen 2",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Honor|Magic5 Lite": {
    blurb: "Le Honor de la gamme Magic, sorti en 2023.",
    specs: {
      "Puce": "Snapdragon 695",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Honor|Magic6 Pro": {
    blurb: "Le Honor de la gamme Magic, sorti en 2024.",
    specs: {
      "Puce": "Snapdragon 8 Gen 3",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Honor|Magic6 Lite": {
    blurb: "Le Honor de la gamme Magic, sorti en 2024.",
    specs: {
      "Puce": "Snapdragon 6 Gen 1",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Honor|Magic7 Pro": {
    blurb: "Le Honor de la gamme Magic, sorti en 2025.",
    specs: {
      "Puce": "Snapdragon 8 Elite",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Honor|Magic7 Lite": {
    blurb: "Le Honor de la gamme Magic, sorti en 2025.",
    specs: {
      "Puce": "Snapdragon 6 Gen 1",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Honor|Magic8 Lite": {
    blurb: "Le Honor de la gamme Magic, sorti en 2025.",
    specs: {
      "Puce": "Snapdragon 6 Gen 4",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|X50": {
    blurb: "Le Vivo de la série X, orientée photo, sorti en 2020.",
    specs: {
      "Puce": "Snapdragon 730",
      "Réseau": "4G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|X50 Pro": {
    blurb: "Le Vivo de la série X, orientée photo, sorti en 2020.",
    specs: {
      "Puce": "Snapdragon 765G",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|X60": {
    blurb: "Le Vivo de la série X, orientée photo, sorti en 2021.",
    specs: {
      "Puce": "Snapdragon 870",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|X60 Pro": {
    blurb: "Le Vivo de la série X, orientée photo, sorti en 2021.",
    specs: {
      "Puce": "Snapdragon 870",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|X70 Pro": {
    blurb: "Le Vivo de la série X, orientée photo, sorti en 2021.",
    specs: {
      "Puce": "Dimensity 1200",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|X70 Pro+": {
    blurb: "Le Vivo de la série X, orientée photo, sorti en 2021.",
    specs: {
      "Puce": "Snapdragon 888+",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|X80": {
    blurb: "Le Vivo de la série X, orientée photo, sorti en 2022.",
    specs: {
      "Puce": "Dimensity 9000",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|X80 Pro": {
    blurb: "Le Vivo de la série X, orientée photo, sorti en 2022.",
    specs: {
      "Puce": "Snapdragon 8 Gen 1",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|X90": {
    blurb: "Le Vivo de la série X, orientée photo, sorti en 2023.",
    specs: {
      "Puce": "Dimensity 9200",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|X90 Pro": {
    blurb: "Le Vivo de la série X, orientée photo, sorti en 2023.",
    specs: {
      "Puce": "Dimensity 9200",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|X100": {
    blurb: "Le Vivo de la série X, orientée photo, sorti en 2023.",
    specs: {
      "Puce": "Dimensity 9300",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|X100 Pro": {
    blurb: "Le Vivo de la série X, orientée photo, sorti en 2023.",
    specs: {
      "Puce": "Dimensity 9300",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|X100 Ultra": {
    blurb: "Le Vivo de la série X, orientée photo, sorti en 2024.",
    specs: {
      "Puce": "Snapdragon 8 Gen 3",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|X200": {
    blurb: "Le Vivo de la série X, orientée photo, sorti en 2024.",
    specs: {
      "Puce": "Dimensity 9400",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|X200 Pro": {
    blurb: "Le Vivo de la série X, orientée photo, sorti en 2024.",
    specs: {
      "Puce": "Dimensity 9400",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|X200 FE": {
    blurb: "Le Vivo de la série X, orientée photo, sorti en 2025.",
    specs: {
      "Puce": "Dimensity 9300+",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|X300": {
    blurb: "Le Vivo de la série X, orientée photo, sorti en 2025.",
    specs: {
      "Puce": "Dimensity 9500",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|X300 Pro": {
    blurb: "Le Vivo de la série X, orientée photo, sorti en 2025.",
    specs: {
      "Puce": "Dimensity 9500",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|X300 Ultra": {
    blurb: "Le Vivo de la série X, orientée photo, sorti en 2026.",
    specs: {
      "Puce": "Snapdragon 8 Elite Gen 5",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|X300 FE": {
    blurb: "Le Vivo de la série X, orientée photo, sorti en 2026.",
    specs: {
      "Puce": "Snapdragon 8 Gen 5",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|V19": {
    blurb: "Le Vivo de la série V, fin et soigné en portrait, sorti en 2020.",
    specs: {
      "Puce": "Snapdragon 712",
      "Réseau": "4G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|V20": {
    blurb: "Le Vivo de la série V, fin et soigné en portrait, sorti en 2020.",
    specs: {
      "Puce": "Snapdragon 720G",
      "Réseau": "4G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|V20 SE": {
    blurb: "Le Vivo de la série V, fin et soigné en portrait, sorti en 2020.",
    specs: {
      "Puce": "Snapdragon 665",
      "Réseau": "4G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|V21": {
    blurb: "Le Vivo de la série V, fin et soigné en portrait, sorti en 2021.",
    specs: {
      "Puce": "Dimensity 800U",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|V21e": {
    blurb: "Le Vivo de la série V, fin et soigné en portrait, sorti en 2021.",
    specs: {
      "Puce": "Snapdragon 720G",
      "Réseau": "4G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|V23": {
    blurb: "Le Vivo de la série V, fin et soigné en portrait, sorti en 2022.",
    specs: {
      "Puce": "Dimensity 920",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|V23e": {
    blurb: "Le Vivo de la série V, fin et soigné en portrait, sorti en 2021.",
    specs: {
      "Puce": "Helio G96",
      "Réseau": "4G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|V25": {
    blurb: "Le Vivo de la série V, fin et soigné en portrait, sorti en 2022.",
    specs: {
      "Puce": "Dimensity 900",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|V25 Pro": {
    blurb: "Le Vivo de la série V, fin et soigné en portrait, sorti en 2022.",
    specs: {
      "Puce": "Dimensity 1300",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|V25e": {
    blurb: "Le Vivo de la série V, fin et soigné en portrait, sorti en 2022.",
    specs: {
      "Puce": "Helio G99",
      "Réseau": "4G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|V27": {
    blurb: "Le Vivo de la série V, fin et soigné en portrait, sorti en 2023.",
    specs: {
      "Puce": "Dimensity 7200",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|V27e": {
    blurb: "Le Vivo de la série V, fin et soigné en portrait, sorti en 2023.",
    specs: {
      "Puce": "Helio G99",
      "Réseau": "4G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|V29": {
    blurb: "Le Vivo de la série V, fin et soigné en portrait, sorti en 2023.",
    specs: {
      "Puce": "Snapdragon 778G",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|V29e": {
    blurb: "Le Vivo de la série V, fin et soigné en portrait, sorti en 2023.",
    specs: {
      "Puce": "Snapdragon 695",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|V30": {
    blurb: "Le Vivo de la série V, fin et soigné en portrait, sorti en 2024.",
    specs: {
      "Puce": "Snapdragon 7 Gen 3",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|V30e": {
    blurb: "Le Vivo de la série V, fin et soigné en portrait, sorti en 2024.",
    specs: {
      "Puce": "Snapdragon 6 Gen 1",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|V40": {
    blurb: "Le Vivo de la série V, fin et soigné en portrait, sorti en 2024.",
    specs: {
      "Puce": "Snapdragon 7 Gen 3",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|V40 Lite": {
    blurb: "Le Vivo de la série V, fin et soigné en portrait, sorti en 2024.",
    specs: {
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|V50": {
    blurb: "Le Vivo de la série V, fin et soigné en portrait, sorti en 2025.",
    specs: {
      "Puce": "Snapdragon 7 Gen 3",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|V50 Lite": {
    blurb: "Le Vivo de la série V, fin et soigné en portrait, sorti en 2025.",
    specs: {
      "Puce": "Snapdragon 685",
      "Réseau": "4G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|V60": {
    blurb: "Le Vivo de la série V, fin et soigné en portrait, sorti en 2025.",
    specs: {
      "Puce": "Snapdragon 7 Gen 4",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|V60 Lite": {
    blurb: "Le Vivo de la série V, fin et soigné en portrait, sorti en 2025.",
    specs: {
      "Puce": "Dimensity 7360 Turbo",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|V70": {
    blurb: "Le Vivo de la série V, fin et soigné en portrait, sorti en 2026.",
    specs: {
      "Puce": "Snapdragon 7 Gen 4",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
  "Vivo|V70 FE": {
    blurb: "Le Vivo de la série V, fin et soigné en portrait, sorti en 2026.",
    specs: {
      "Puce": "Dimensity 7360 Turbo",
      "Réseau": "5G",
      "Connecteur": "USB-C",
    },
  },
};
