// Les formes des réponses de l'API, telles que le front les utilise.

export type ProductKind = "phone" | "tablet" | "laptop" | "watch" | "accessory" | "audiovisual";
export type Condition = "new" | "refurbished";
export type ProductStatus = "draft" | "published";
// reserved, picked_up, expired : les états d'une réservation au magasin (14/11).
export type OrderStatus =
  | "pending"
  | "confirmed"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "reserved"
  | "picked_up"
  | "expired"
  // Une livraison dont l'argent est arrivé, ou dont le colis a été refusé (17/11, lot 4).
  | "collected"
  | "returned";
export type OrderType = "delivery" | "pickup" | "in_store" | "exchange";
export type PaymentMethod = "cash" | "baridimob" | "ccp" | "card" | "transfer";
// customer : le client du site. Les trois autres sont le personnel du back-office, en escalier :
// admin (le « Gérant »), store_manager (responsable magasin), order_manager, technician : voir features/admin/access.ts.
export type Role = "customer" | "order_manager" | "admin" | "technician" | "store_manager";
export type Options = Record<string, string>;

type Pagination = { page: number; limit: number; total: number; pages: number };
export type Page<T> = { data: T[]; pagination: Pagination };

// Une marque telle que la Boutique la voit : seulement celles qui ont des produits publiés.
export type Brand = {
  name: string;
  slug: string;
  logoUrl: string | null;
  productCount: number;
  // Un type d'accessoires (Chargeurs) : ses marques (Apple, Samsung, Anker) qui ont des produits
  // publiés, et le nombre de produits publiés sans marque (la carte « Autres »). Absents d'une
  // réponse mise en cache avant l'étape marque (12/11), vides pour une marque d'appareils.
  makers?: Maker[];
  withoutMaker?: number;
};

// Une marque d'accessoires telle que la Boutique la voit : seulement celles qui ont des produits publiés.
export type Maker = { name: string; slug: string; logoUrl: string | null; productCount: number };

// Une photo de la composition d'une catégorie : sa place en % du cadre 5:4, comme sur le socle
// de l'accueil (null : la place de départ, choisie par le front).
export type CategoryPhoto = {
  slot: string;
  url: string;
  x: number | null;
  y: number | null;
  w: number | null;
  z: number | null;
};

export type Category = {
  id: number;
  name: string;
  slug: string;
  kind: ProductKind;
  productCount: number;
  brands: Brand[];
  // Des produits publiés sans marque : la Boutique ajoute une carte « Autres ».
  hasUnbranded: boolean;
  // La catégorie mise en avant sur l'accueil : une seule, calculée par l'API (11/11).
  featured: boolean;
  minPrice: number | null;
  // La composition de photos réglée dans Personnalisation (vide si rien n'est réglé), et la photo
  // du produit le plus récent, pour une catégorie sans composition.
  photos: CategoryPhoto[];
  fallbackImage: string | null;
};

export type ProductCard = {
  id: number;
  // Présents pour les cartes des derniers arrivages, qui représentent une variante précise.
  arrivalVariantId?: number;
  // La référence de cet exemplaire (30/11) : pour retrouver l'appareil exact dans la fiche du produit.
  arrivalReference?: string;
  arrivalColor?: string | null;
  arrivalOptions?: Options;
  arrivalBattery?: number | null;
  arrivalBatteryMax?: number | null;
  // « Bonne affaire » : le bandeau violet.
  arrivalFeatured?: boolean;
  name: string;
  slug: string;
  minPrice: number;
  brand: string | null;
  image: string | null;
  category: { name: string; slug: string };
  inStock: boolean;
  hasNew: boolean;
  hasRefurbished: boolean;
  // Le prix le plus bas en stock de chaque état (null s'il n'y en a pas) et ce qui reste.
  newFrom: number | null;
  refurbishedFrom: number | null;
  newStock: number;
  refurbishedCount: number;
};

export type Gift = {
  reference: string;
  name: string;
  options: Options;
  price: number;
  quantity: number;
  image: string | null;
  available: boolean;
};

export type Variant = {
  // La référence de l'unique appareil qui reste (lot) : celle à montrer au client.
  unitReference?: string | null;
  reference: string;
  options: Options;
  price: number;
  stock: number;
  condition: Condition;
  grade: number | null;
  batteryHealth: number | null;
  // Le haut de la fourchette d'un lot ; absent ou null = batterie exacte.
  batteryHealthMax?: number | null;
  // « Bonne affaire ».
  featured?: boolean;
  // « Fourni avec » : chargeur, câble… Absent d'une API pas encore déployée.
  included?: string[];
  replacedParts: string[];
  // Les pièces changées qui ne sont pas d'origine (les autres le sont).
  compatibleParts: string[];
  defects: string[];
  // Les points posés à la main sur le dessin (27/11), pour les valeurs qui ne sont pas dans les listes. Facultatif exprès :
  // une réponse mise en cache avant cette version ne l'a pas.
  diagramMarks?: DiagramMarks;
  limitations: string[];
  // Une affaire : avec ou sans sa boîte d'origine (null pour un neuf scellé, ou pour une
  // affaire importée dont l'annonce n'en parlait pas), et les détails du gérant.
  withBox: boolean | null;
  details: string | null;
  usage?: string | null;
  runs?: string | null;
  // Facultatifs exprès : une réponse mise en cache avant le vrai catalogue (partie B)
  // ne les a pas. La garantie en mois, l'origine (« Europe ») et la référence du magasin.
  warrantyMonths?: number | null;
  origin?: string | null;
  gifts: Gift[];
  // Les téléphones de cette variante d'accessoire (une taille de verre, 12/11) ; vide sinon.
  compatibleModels?: ModelRef[];
  // Les photos et la vidéo de CET exemplaire (26/11). Facultatif exprès, comme la garantie : une réponse mise en
  // cache avant cette version ne l'a pas.
  media?: VariantMedia[];
};

// Un point du dessin d'un reconditionné, dans le repère du dessin (220 sur 200), le même pour tous les appareils.
export type DiagramPoint = { x: number; y: number };

// Les points posés à la main, par étiquette : `parts` pour les pièces remplacées, `defects` pour les défauts visibles.
export type DiagramMarks = { parts: Record<string, DiagramPoint>; defects: Record<string, DiagramPoint> };

// Une photo, ou la vidéo (avec sa vignette) d'une variante.
export type VariantMedia = { kind: "photo" | "video"; url: string; posterUrl: string | null };

type ModelRef = { brand: string; name: string; slug: string };

export type ProductDetail = {
  id: number;
  name: string;
  slug: string;
  description: string;
  specs: Options;
  minPrice: number;
  category: { name: string; slug: string; kind: ProductKind };
  // La marque de la Boutique, pour le fil d'Ariane ; null = rangé dans « Autres ».
  brand: { name: string; slug: string } | null;
  // La marque d'un accessoire (Anker), pour le fil d'Ariane ; absente ou null sans marque.
  maker?: { name: string; slug: string } | null;
  deviceModel: ModelRef | null;
  // La série du modèle, pour le fil d'Ariane ; null = pas de série (accessoire, modèle non rangé).
  series: { name: string; slug: string } | null;
  compatibleModels: ModelRef[];
  images: { id: number; url: string }[];
  variants: Variant[];
  // La lueur choisie pour le modèle (affiche Neuf / Affaire sans couleur) ; null sans modèle.
  posterColor: string | null;
  // Les couleurs du modèle, dans leur ordre, avec leur photo (étape Couleur) ; [] sans modèle.
  colors: { name: string; photoUrl: string | null }[];
};

// ---------- Le catalogue des accessoires (refonte du 12/11) ----------

// Un accessoire tel que la page Accessoires le montre : sa carte, et de quoi la filtrer.
export type AccessoryItem = {
  name: string;
  slug: string;
  image: string | null;
  // Le slug de son type (Chargeurs, Coques…).
  type: string;
  // Sa marque dans le type (Anker), null sans marque (les verres incassables).
  maker: { name: string; slug: string } | null;
  // Le prix le plus bas en stock, sinon le plus bas tout court.
  minPrice: number;
  // Les variantes n'ont pas toutes le même prix : la carte écrit « dès ».
  hasRange: boolean;
  inStock: boolean;
  // Les valeurs de chaque option, dans l'ordre des variantes : la ligne d'aide de la carte.
  options: Record<string, string[]>;
};

// `GET /accessories/:category` : les types (avec leurs marques) et tous les accessoires publiés.
export type AccessoryCatalog = {
  category: { name: string; slug: string };
  types: {
    id: number;
    name: string;
    slug: string;
    // Son affiche ; absente d'une API pas encore à jour.
    coverUrl?: string | null;
    photos: CategoryPhoto[];
    makers: { name: string; slug: string; logoUrl: string | null }[];
  }[];
  products: AccessoryItem[];
};

// ---------- Les affiches de séries ----------

// Une offre en stock d'un appareil. `reference` manque pour un produit sans marque (la recherche n'en a que les prix).
export type DeviceOffer = {
  condition: "new" | "refurbished";
  // La gamme de cette configuration d'un PC, « Gaming : haut de gamme ».
  usage?: string;
  price: number;
  reference?: string;
  options: Options;
  // L'état d'une occasion ; absent quand il n'est pas renseigné. `defects` et `parts` (pièces changées) sont des nombres.
  battery?: number;
  grade?: number;
  defects?: number;
  parts?: number;
  limitations?: string[];
  withBox?: boolean;
};

// Un appareil d'une série : ce que lit la recherche par usage et budget (24/12). `offers` va du moins cher au plus cher ; vide, on n'en
// a plus.
export type SeriesDevice = {
  name: string;
  slug: string;
  // Le fabricant (« Dell »), écrit sur la carte ; null pour un produit sans marque.
  maker: string | null;
  image: string | null;
  usage?: string;
  // Ses caractéristiques, comme sur l'affiche de sa série ; absentes d'une API pas encore à jour.
  specs?: [string, string][];
  offers: DeviceOffer[];
  // Toutes les couleurs du modèle, celles sans stock comprises ; absentes d'une API pas encore à jour.
  colors?: { name: string; image?: string }[];
};

// Une affiche de la page « choisis ta série ».
export type SeriesSummary = {
  name: string;
  slug: string;
  coverUrl: string | null;
  // Tous les modèles de la série, dans l'ordre de l'affiche, ceux pas encore en vente compris.
  models: string[];
  // Ses appareils, épuisés compris ; absent d'une API pas encore à jour.
  devices?: SeriesDevice[];
  // Le plus bas en stock, neuf scellé ou affaire ; null = série épuisée.
  fromPrice: number | null;
  // Les prix des appareils en stock (budget du comptoir) ; absent d'une API pas encore à jour.
  prices?: number[];
  soldOut: boolean;
  // De quoi faire l'affiche de secours sans couverture : photo et couleur du premier modèle.
  fallback: { image: string | null; color: string | null };
};

// Les séries d'une marque, dans `GET /series?category=` sans marque (12/11) : la Boutique en
// reçoit toutes les marques d'un coup et passe de l'une à l'autre sans nouvel appel.
export type BrandSeries = {
  brand: { name: string; slug: string; logoUrl: string | null };
  series: SeriesSummary[];
};

// Une colonne de l'affiche d'une série. Un modèle sans fiche publiée y est aussi, grisé :
// `onSale` faux, pas de `productSlug` (donc pas de lien), ni photo, ni prix.
export type PosterModel = {
  name: string;
  productSlug: string | null;
  onSale: boolean;
  image: string | null;
  specs: [string, string][];
  // Les couleurs officielles du modèle dans le monde, sans rapport avec le stock (le stock
  // par couleur est sur la page Neuf scellé).
  colors: string[];
  // La photo de chaque couleur, par nom ; absente si aucune n'a de photo.
  colorPhotos?: Record<string, string>;
  newFrom: number | null;
  dealFrom: number | null;
  soldOut: boolean;
  // La lueur choisie par le gérant parmi `colors`, sinon la première (null = lueur neutre).
  posterColor: string | null;
};

export type SeriesPoster = {
  name: string;
  slug: string;
  category: { name: string; slug: string };
  brand: { name: string; slug: string };
  models: PosterModel[];
};

export type CartItem = { reference: string; quantity: number };

export type CartLine = {
  reference: string;
  productId: number;
  name: string;
  slug: string;
  image: string | null;
  options: Options;
  condition: Condition;
  conditionReport: string | null;
  // La garantie en mois (null pour un accessoire ; absente d'une réponse en cache).
  warrantyMonths?: number | null;
  unitPrice: number;
  normalPrice: number;
  quantity: number;
  maxQuantity: number;
  lineTotal: number;
  isGift: boolean;
  giftFor: string | null;
  problem: string | null;
};

export type CartPreview = {
  lines: CartLine[];
  unavailable: string[];
  notices: string[];
  limitations: { reference: string; name: string; limitations: string[] }[];
  subtotal: number;
  shippingFee: number;
  total: number;
  canOrder: boolean;
  cartHash: string;
};

type OrderItem = {
  reference: string;
  name: string;
  options: Options;
  condition: Condition;
  conditionReport: string | null;
  // La garantie au jour de la commande (null pour un accessoire ou une commande d'avant).
  warrantyMonths?: number | null;
  unitPrice: number;
  // Le prix d'achat au jour de la commande : envoyé au back-office seulement, après le code.
  unitCost?: number | null;
  quantity: number;
  isGift: boolean;
  product?: { slug: string } | null;
  // La photo de l'article (05/12) : absente d'une API pas encore déployée.
  image?: string | null;
};

export type ReceiptState = { uploadedAt: string; refusedAt: string | null; refusalReason: string | null };

// Une photo de l'appareil (17/12) : l'image en base64, telle que la base la rend.
export type OrderPhoto = { id: number; mimeType: string; data: string };

export type OrderDetail = {
  // Les photos ajoutées par le magasin avant la confirmation : leurs numéros seulement, les images se lisent à part.
  photos?: { id: number }[];
  number: number;
  reference: string;
  status: OrderStatus;
  createdAt: string;
  // Le type, le numéro du jour et le créneau d'un retrait (14/11).
  type: OrderType;
  dailyNumber: number;
  pickupDate: string | null;
  pickupTime: string | null;
  // La réservation illimitée avec avance BaridiMob (18/11) : l'avance demandée, le numéro (null tant que le magasin
  // ne l'a pas envoyé : il n'est visible qu'à partir de là), quand il a été envoyé et quand l'avance a été reçue.
  reservationMode?: "two_days" | "unlimited" | null;
  advanceAmount?: number | null;
  baridiNumber?: string | null;
  ccpNumber?: string | null;
  // La fin du délai d'un jour pour verser l'avance (20/12) ; null : pas de délai en cours.
  reservedUntil?: string | null;
  baridiSharedAt?: string | null;
  advancePaidAt?: string | null;
  // Le reçu BaridiMob envoyé par le client (12/12) : seulement son état, jamais la photo. null : rien envoyé.
  receipt?: ReceiptState | null;
  subtotal: number;
  shippingFee: number;
  total: number;
  // null pour un retrait ou une vente au magasin.
  wilaya: string | null;
  commune: string | null;
  fullName?: string;
  phone?: string;
  address?: string;
  note?: string | null;
  items: OrderItem[];
};

export type OrderSummary = {
  number: number;
  reference: string;
  status: OrderStatus;
  // Le type et le premier article (23/11, cartes de Mon compte) : absents d'une API pas encore déployée.
  type?: OrderType;
  createdAt: string;
  total: number;
  _count: { items: number };
  firstItem?: { name: string; image: string | null } | null;
};

export type User = {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  role: Role;
  addressWilaya: string | null;
  addressCommune: string | null;
  addressLine: string | null;
  theme: "light" | "dark" | null;
  createdAt: string;
};

export type ApiError = { status: number; data?: { error?: { message?: string; details?: unknown } } };
