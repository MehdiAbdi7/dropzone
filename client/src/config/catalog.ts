import type { Condition, OrderStatus, OrderType, PaymentMethod, ProductKind } from "@/types/api";

// Les listes à cocher du back-office (table `choices` de l'API).
// Les listes « Fourni avec (téléphone) », « Fourni avec (PC portable) »… (page Listes) : leurs valeurs sont cochées dans le
// champ `included` de la variante, pas dans ses options. La même règle que l'API (choiceRename.ts).
export const INCLUDED_PREFIX = "Fourni avec";

export type ChoiceGroup =
  | "storage"
  | "color"
  | "ram"
  | "processor"
  | "keyboard"
  | "size"
  | "connectivity"
  | "replaced_part"
  | "defect"
  | "limitation"
  | "sim"
  | "gpu"
  | "origin"
  | "usage";

// Les options d'une variante, selon la sorte de produit. `key` est le texte affiché
// au client et rangé dans `options` ; `group` est la liste où piocher les valeurs.
export const OPTION_FIELDS: Record<ProductKind, { key: string; group: ChoiceGroup }[]> = {
  // La couleur d'abord (25/11) : c'est elle qui porte la photo, puis ce qui distingue deux variantes de la même couleur.
  phone: [
    { key: "Couleur", group: "color" },
    // Pas de RAM (01/01, demande de Mehdi) : le modèle la fixe, l'API la met toute seule (deviceRam.ts).
    { key: "Stockage", group: "storage" },
    { key: "SIM", group: "sim" },
  ],
  tablet: [
    { key: "Couleur", group: "color" },
    { key: "Stockage", group: "storage" },
    { key: "Connectivité", group: "connectivity" },
    { key: "SIM", group: "sim" },
  ],
  laptop: [
    { key: "Processeur", group: "processor" },
    { key: "RAM", group: "ram" },
    { key: "Stockage", group: "storage" },
    { key: "Carte graphique", group: "gpu" },
    { key: "Clavier", group: "keyboard" },
    { key: "Couleur", group: "color" },
  ],
  watch: [
    { key: "Taille", group: "size" },
    { key: "Couleur", group: "color" },
    { key: "Connectivité", group: "connectivity" },
  ],
  accessory: [{ key: "Couleur", group: "color" }],
  audiovisual: [{ key: "Couleur", group: "color" }],
};

// PostgreSQL range un objet JSONB par longueur de clé, pas dans l'ordre d'écriture :
// l'ordre d'affichage des options et des caractéristiques est donc fixé ici.
export const OPTION_ORDER = [
  "Stockage",
  "RAM",
  "Processeur",
  "Carte graphique",
  "Clavier",
  "Taille",
  "Couleur",
  "Connectivité",
  "SIM",
];

// L'ordre des choix du neuf dans la Boutique : ce que le client choisit d'abord.
// La couleur pour un téléphone, une tablette ou une montre ; la puissance pour un PC.
export const OPTION_ORDER_BY_KIND: Record<ProductKind, string[]> = {
  phone: ["Couleur", "Stockage", "SIM", "RAM"],
  tablet: ["Couleur", "Stockage", "Connectivité", "SIM"],
  watch: ["Couleur", "Taille", "Connectivité"],
  laptop: ["Processeur", "RAM", "Stockage", "Carte graphique", "Clavier", "Couleur"],
  // Un accessoire : pour quel modèle, la taille d'écran d'un verre (refonte du 12/11), puis la
  // puissance, la longueur, le courant, le câble du pack, et la couleur.
  accessory: ["Modèle", "Taille de l'écran", "Puissance", "Longueur", "Courant", "Câble", "Couleur"],
  audiovisual: ["Couleur"],
};
// La même liste que l'API (series.service.ts), pour les 4 lignes de l'affiche d'une série.
export const SPEC_ORDER = [
  "Écran",
  "Luminosité",
  "Puce",
  "Processeur",
  "Détail du processeur",
  "Carte graphique",
  "Graphique intégré",
  "Mémoire graphique",
  "RAM",
  "Type de mémoire",
  "Stockage",
  "SIM",
  "Appareil photo",
  "Batterie",
  "Charge",
  "Autonomie",
  "Clavier",
  "Type de clavier",
  "Connectivité sans fil",
  "Connecteur",
  "Ports",
  "Webcam",
  "Boîtier",
  "Étanchéité",
  "Vidéo",
  "Poids",
  "Système",
  "Usage",
];

// Les caractéristiques proposées par défaut dans le formulaire, selon la sorte.
export const SPEC_SUGGESTIONS: Record<ProductKind, string[]> = {
  phone: ["Écran", "Puce", "Appareil photo", "Batterie", "Connecteur"],
  tablet: ["Écran", "Puce", "Appareil photo", "Batterie"],
  laptop: ["Écran", "Luminosité", "Détail du processeur", "Type de clavier", "Connectivité sans fil", "Ports", "Webcam", "Autonomie", "Poids"],
  watch: ["Puce", "Autonomie", "Étanchéité"],
  accessory: [],
  audiovisual: ["Autonomie", "Étanchéité"],
};

export const DEVICE_KINDS: ProductKind[] = ["phone", "tablet", "laptop", "watch"];

export const KIND_LABELS: Record<ProductKind, string> = {
  phone: "Smartphone",
  tablet: "Tablette",
  laptop: "PC portable",
  watch: "Montre",
  accessory: "Accessoire",
  audiovisual: "Audiovisuel",
};

// Le nom court d'une catégorie, là où la place manque (le choix de la Boutique, le parcours d'un appareil).
export const SHORT_CATEGORY: Partial<Record<ProductKind, string>> = { laptop: "PC portables" };

export const CONDITION_LABELS: Record<Condition, string> = {
  new: "Neuf scellé",
  refurbished: "Occasion",
};

// Les trois familles de la fiche d'état d'une affaire.
export const FAMILIES = [
  { field: "limitations", group: "limitation", label: "Limitations" },
  { field: "replacedParts", group: "replaced_part", label: "Pièces remplacées" },
  { field: "defects", group: "defect", label: "Défauts visibles" },
] as const;

export const CHOICE_GROUP_LABELS: Record<ChoiceGroup, string> = {
  storage: "Stockage",
  color: "Couleurs",
  ram: "RAM (PC portables)",
  processor: "Processeurs",
  keyboard: "Claviers",
  size: "Tailles de boîtier",
  connectivity: "Connectivité",
  replaced_part: "Pièces remplacées",
  defect: "Défauts visibles",
  limitation: "Limitations",
  sim: "SIM",
  gpu: "Cartes graphiques",
  origin: "Pays d'origine",
  usage: "Usage",
};

// Le nom de chaque étape, le même pour le client (suivi, compte) et pour le magasin (colonnes, fenêtre, tableau de bord) : au
// téléphone, ils parlent des mêmes mots (23/12, demande de Mehdi). « Encaissée » est la seule étape propre au magasin.
export const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "À confirmer",
  confirmed: "En préparation",
  shipped: "Expédiée",
  delivered: "Livrée",
  cancelled: "Annulée",
  reserved: "Réservée",
  picked_up: "Récupérée",
  expired: "Expirée",
  collected: "Encaissée",
  returned: "Retournée",
};

export const ORDER_TYPE_LABELS: Record<OrderType, string> = {
  delivery: "Livraison",
  pickup: "Réservation au magasin",
  in_store: "Vente au magasin",
  exchange: "Échange",
};

// Dans l'ordre de la liste déroulante : Espèces d'abord, choisi par défaut (14/11).
export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: "Espèces",
  baridimob: "BaridiMob",
  ccp: "CCP",
  card: "Carte",
  transfer: "Virement",
};

// Ce que chaque statut veut dire pour le client (CGV et page de suivi).
export const STATUS_STEPS: { status: OrderStatus; text: string }[] = [
  { status: "pending", text: "Commande reçue, le magasin va vous appeler pour la confirmer." },
  { status: "confirmed", text: "Commande confirmée, le colis se prépare." },
  { status: "shipped", text: "Colis remis à la société de livraison." },
  { status: "delivered", text: "Colis livré et payé à la livraison." },
];

// Les étapes d'une réservation au magasin (14/11).
export const PICKUP_STEPS: { status: OrderStatus; text: string }[] = [
  { status: "reserved", text: "Appareil réservé à votre nom jusqu'à la fermeture du magasin le jour choisi." },
  { status: "picked_up", text: "Récupéré et payé au magasin." },
];
