import type { ReactNode } from "react";
import { FREE_SHIPPING_FROM, SHIPPING_FEE } from "@/config/shipping";
import { STORE_INFO } from "@/config/storeInfo";
import { formatPrice } from "@/lib/format";
import type { ProductKind } from "@/types/api";
import { besideCard, type SpecRow } from "./specRows";

// Ce que dit chaque onglet d'une fiche (26/12, demandes de Mehdi) : l'essentiel en grand, ce qui décide l'achat, avec ce qui le
// précise juste dessous ; puis le reste par familles, chacune avec son titre. FactSheet les affiche.
export type KeyFact = { label: string; value: ReactNode; detail?: ReactNode };
export type FactRow = [label: string, value: ReactNode];
export type FactGroup = { title: string; rows: FactRow[] };
export type Sheet = { keys?: KeyFact[]; groups: FactGroup[] };

type Plan = { keys: string[]; families: { title: string; labels: string[] }[] };

// L'ordre des libellés est celui de l'affichage.
const PORTABLE: Plan = {
  keys: ["Puce", "RAM", "Stockage", "Écran"],
  families: [
    { title: "Photo et autonomie", labels: ["Appareil photo", "Caméra avant", "Vidéo", "Batterie", "Autonomie", "Charge", "Cycle de charge"] },
    { title: "Connexions et système", labels: ["Connecteur", "Réseau", "Réseaux", "SIM", "Connectivité", "Système"] },
    { title: "Format et résistance", labels: ["Résistance à l'eau", "Poids", "Dimensions"] },
  ],
};
const LAPTOP: Plan = {
  keys: ["Processeur", "RAM", "Stockage", "Écran"],
  families: [
    { title: "Image", labels: ["Carte graphique", "Graphique intégré", "Luminosité", "Webcam"] },
    { title: "Clavier et connexions", labels: ["Clavier", "Type de clavier", "Ports", "Connecteur", "Connectivité sans fil"] },
    { title: "Au quotidien", labels: ["Système", "Autonomie", "Batterie", "Charge", "Cycle de charge", "Poids", "Dimensions"] },
  ],
};
// La carte graphique d'un PC pèse plus dans son prix que le processeur ou la RAM (27/12, remarques de Mehdi : noyée dans « Image »,
// sa mémoire en ligne à part). Elle se lit avec sa mémoire, « RTX 3080 8 Go » ; dédiée, elle passe en tête ; intégrée (« Iris Xe »),
// elle n'a rien à mettre en avant.
const CARD = "Carte graphique";
const VIDEO_MEMORY = "Mémoire vidéo (VRAM)";
const SIZE = /\d+[ \u00a0]Go/;

function withMemory(rows: SpecRow[]): SpecRow[] {
  const size = SIZE.exec(rows.find(([label]) => label === VIDEO_MEMORY)?.[1] ?? "")?.[0];
  if (!rows.some(([label]) => label === CARD)) return rows;
  return rows.flatMap(([label, value]): SpecRow[] =>
    label === VIDEO_MEMORY ? [] : [[label, label === CARD && size && !SIZE.test(value) ? `${value} ${size}` : value]],
  );
}

const PLANS: Partial<Record<ProductKind, Plan>> = { phone: PORTABLE, tablet: PORTABLE, watch: PORTABLE, laptop: LAPTOP };
// Un accessoire n'a rien à mettre en grand : ses quelques caractéristiques se suivent.
const PLAIN: Plan = { keys: [], families: [] };

// Une caractéristique qui en précise une autre se lit dessous : « 16 Go », puis « DDR4 ».
// Le graphique intégré d'un PC à carte dédiée se lit sous elle (27/12, remarque de Mehdi : seul dans son bloc, pas la peine).
const PRECISIONS: Record<string, string> = { Processeur: "Détail du processeur", RAM: "Type de mémoire", "Carte graphique": "Graphique intégré" };

// Ce qui va avec la garantie, jamais dans la fiche technique.
const PAPERS = ["Garantie", "Origine", "Boîte", "Référence"];
// L'usage et sa gamme sont écrits en haut de la fiche, sous le nom (27/12, remarque de Mehdi : en bas, ils étaient tassés).
const IN_TITLE = "Usage";

// Où couper une valeur en deux, le nom puis ce qui le précise : « 6,9 pouces | OLED, 120 Hz » (un écran saisi « 14 WUXGA » gagne
// son unité), « 512 Go | SSD + 1 To HDD », « Snapdragon 8 Gen 3 | for Galaxy », « Apple M4 Max | 14 cœurs ».
const SCREEN = /^(\d{1,2}(?:,\d{1,2})?)(?: pouces)?(?:,? (.+))?$/;
const CUTS = [/^(\d+ [GT]o) (.+)$/, /^(.+?) ((?:\(|for |\d+ cœurs).*)$/];

export function splitValue(label: string, text: string): [value: string, detail?: string] {
  const value = text.replaceAll("\u00a0", " ");
  if (label === "Écran") {
    const screen = SCREEN.exec(value);
    return screen ? [`${screen[1]} pouces`, screen[2]] : [value];
  }
  const cut = CUTS.map((pattern) => pattern.exec(value)).find(Boolean);
  return cut ? [cut[1], cut[2]] : [value];
}

const pick = (rows: SpecRow[], labels: string[]) => labels.flatMap((label) => rows.filter(([one]) => one === label));

// La fiche technique d'un produit. Une famille sans rien à dire n'a pas de titre ; un libellé inconnu vient à la fin.
export function technicalSheet(all: SpecRow[], kind: ProductKind): Sheet {
  const rows = withMemory(besideCard(all)).filter(([label]) => !PAPERS.includes(label) && label !== IN_TITLE);
  const { keys: planned, families } = PLANS[kind] ?? PLAIN;
  const dedicated = kind === "laptop" && rows.some(([label, value]) => label === CARD && SIZE.test(value));
  const keys = dedicated ? [CARD, ...planned] : planned;
  const shown = pick(rows, keys);
  const precisions = shown.flatMap(([label]) => PRECISIONS[label] ?? []);
  const known = new Set([...keys, ...precisions, ...families.flatMap(({ labels }) => labels)]);
  return {
    keys: shown.map(([label, text]) => {
      const [value, detail] = splitValue(label, text);
      // « 16 Go DDR5 5600 MHz » dit déjà tout : le type de mémoire de la fiche ne se répète pas.
      const written = label === "RAM" && /DDR|unifiée/.test(text) ? undefined : rows.find(([one]) => one === PRECISIONS[label])?.[1];
      const precision = written && label === CARD ? `Intégré : ${written}` : written;
      return { label, value, detail: [detail, precision].filter(Boolean).join(", ") || undefined };
    }),
    groups: [
      ...families.map(({ title, labels }) => ({ title, rows: pick(rows, labels.filter((label) => !keys.includes(label) && !precisions.includes(label))) })),
      { title: "Et aussi", rows: rows.filter(([label]) => !known.has(label)) },
    ].filter((group) => group.rows.length > 0),
  };
}

export const paperRows = (all: SpecRow[]) => pick(all, PAPERS);

// L'onglet de la livraison : sur ordinateur, rien ne la disait avant de commander. Seulement ce que le site annonce déjà ailleurs
// (panier, conditions de vente) : jamais une promesse nouvelle ici. `papers` : un neuf n'a pas d'état à raconter, sa garantie est ici.
export function deliverySheet(price: number, kind: ProductKind, papers: SpecRow[] = []): Sheet {
  const phone = kind === "laptop" ? STORE_INFO.phones.laptops : STORE_INFO.phones.smartphones;
  const isWarranty = ([label]: SpecRow) => label === "Garantie";
  return {
    keys: [
      ...papers.filter(isWarranty).map(([label, value]) => ({ label, value })),
      { label: "Livraison", value: "69 wilayas", detail: "À domicile" },
      { label: "Frais de livraison", value: price >= FREE_SHIPPING_FROM ? "Offerts" : formatPrice(SHIPPING_FEE) },
      { label: "Paiement", value: "À la livraison", detail: "En espèces" },
    ],
    groups: [
      {
        title: "Bon à savoir",
        rows: [
          ["Retrait au magasin", `${STORE_INFO.town}, ${STORE_INFO.city}, avec une avance`],
          ["Annulation", "Possible avant l'expédition"],
          // Des espaces insécables : un numéro ne se coupe pas en deux lignes.
          ["Une question ?", phone.replaceAll(" ", "\u00a0")],
          ...papers.filter((row) => !isWarranty(row)),
        ],
      },
    ],
  };
}
