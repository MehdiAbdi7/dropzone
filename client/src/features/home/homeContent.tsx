import {
  AlertIcon,
  CashIcon,
  ClipboardCheckIcon,
  DocumentIcon,
  EyeIcon,
  GlobeIcon,
  PackageIcon,
  ShieldIcon,
  StoreIcon,
  SwapIcon,
  TruckIcon,
} from "@/components/ui/icons";
import { FREE_SHIPPING_FROM } from "@/config/shipping";
import { STORE_INFO } from "@/config/storeInfo";
import { formatPrice } from "@/lib/format";
import type { Guarantee } from "./Guarantees";

// Les textes et les tailles de l'accueil. La page (app/(shop)/page.tsx) et ses parties
// (HomeSections) les lisent ici : un texte à changer se trouve à un seul endroit.

// Rien d'inventé : chaque garantie est un fait (règle du serveur, façon de vendre
// du magasin, chiffre relevé sur Instagram).
export const TOP_GUARANTEES: Guarantee[] = [
  {
    icon: <GlobeIcon />,
    title: "Sélection d'Europe",
    text: "PC, mobiles, tablettes",
  },
  {
    icon: <TruckIcon />,
    title: "Livraison 69 wilayas",
    text: `Offerte dès ${formatPrice(FREE_SHIPPING_FROM)}`,
  },
  {
    icon: <CashIcon />,
    title: "Paiement",
    text: "à la livraison",
  },
  {
    icon: <ClipboardCheckIcon />,
    title: "Occasions",
    text: "décrites en détail",
  },
];

export const BOTTOM_GUARANTEES: Guarantee[] = [
  {
    icon: <StoreIcon />,
    title: `Magasin à ${STORE_INFO.town}`,
    text: STORE_INFO.city,
  },
  // La durée exacte dépend de l'appareil (STORE_INFO.warranty).
  {
    icon: <ShieldIcon />,
    title: "Garantie incluse",
    text: "De 3 à 12 mois selon l'appareil",
  },
  {
    icon: <PackageIcon />,
    title: "Suivi de commande",
    text: "Avec votre numéro et votre téléphone",
  },
  {
    icon: <DocumentIcon />,
    title: "Conditions claires",
    text: "Mentions légales et CGV",
  },
];

// Les trois familles de la fiche d'une affaire.
export const FAMILIES = [
  {
    title: "Limitations",
    icon: <AlertIcon />,
    tone: "bg-red-soft text-red",
    text: "Ce que l'appareil ne fait pas, par exemple « Wi-Fi seulement ». Toujours affiché en premier, et à accepter avant de commander.",
  },
  {
    title: "Pièces remplacées",
    icon: <SwapIcon />,
    tone: "bg-blue-soft text-blue-ink",
    text: "Caméra, batterie ou écran changés : d'origine ou compatibles, on vous le dit pièce par pièce.",
  },
  {
    title: "Défauts visibles",
    icon: <EyeIcon />,
    tone: "bg-amber-soft text-gold",
    text: "Une rayure, un cache arrière fissuré : rien qui gêne l'usage.",
  },
];

// La largeur des socles du hero et du bandeau des affaires.
// Sur ordinateur, `hero-stage` (utilities.css) borne aussi la largeur par la hauteur du hero.
// `stage-quiet` (22/12, demande de Mehdi) : sans le halo bleu et rouge derrière le socle, trop présent.
export const HERO_STAGE =
  "hero-stage stage-quiet mx-auto w-full max-w-[360px] sm:max-w-[460px] lg:max-w-[580px] lg:translate-y-4";
// `lit-stage` : la même lumière sur le mur et dans le sol que le hero (30/12, demande de Mehdi).
export const DEALS_STAGE = "lit-stage stage-quiet mx-auto w-full max-w-[300px] md:max-w-[380px]";
