// Les caractéristiques d'un modèle en quelques lettres (24/12, demande de Mehdi) : sur téléphone, elles tiennent sur une ligne à côté des
// autres (« 6,9″ », « A20 Pro », « 48 Mpx », « 45 h »). Le texte en entier est sur la fiche. Sans React.
import { cameraZoom } from "./cameraZoom";
import { pickedUsages, USAGE_TIERS, usageShort } from "./usage";

export type ShortSpec = { key: string; label: string; value: string };

// « Snapdragon 8 Elite Gen 5 » : la marque de la puce passe dans le petit mot du dessous, sa colonne n'est pas plus large que les autres
// (25/12, demande de Mehdi). Une puce d'Apple n'a pas de marque : « A20 Pro », « Puce ».
const CHIP_MAKERS = /^(Snapdragon|Exynos|Dimensity|Helio|Tensor|Kirin|Unisoc) (?=\S)/;

// `only` : rien à écrire quand le texte ne dit pas ce qu'on cherche.
const SHORT: { key: string; label: string; only?: boolean; pc?: boolean; read: (text: string) => string | undefined }[] = [
  { key: "Écran", label: "Écran", read: (text) => text.match(/^([\d,]+)(?: |$)/)?.[1]?.concat("″") },
  // Un PC (27/12, demande de Mehdi) : sous le modèle, seulement ce qu'aucune de ses configurations ne change. La définition
  // de l'écran, le clavier, le système et l'autonomie peuvent différer d'un exemplaire à l'autre : la fiche les dit.
  { key: "Poids", label: "Poids", only: true, pc: true, read: (text) => text.match(/[\d,]+ ?kg/)?.[0] },
  { key: "Ports", label: "Prises", only: true, pc: true, read: (text) => [/thunderbolt/i.test(text) ? "Thunderbolt" : /usb-c/i.test(text) ? "USB-C" : null, /hdmi/i.test(text) ? "HDMI" : null].filter(Boolean).join(" · ") || undefined },
  // « Exynos 2600 (Europe) ou Snapdragon… » : la première. Sans la marque ni « Bionic », qui n'aident pas à choisir.
  { key: "Puce", label: "Puce", read: (text) => text.split(/ \(|;| ou /)[0].replace(/^MediaTek | for Galaxy$| Bionic$/g, "") },
  // Le premier capteur écrit est le principal.
  { key: "Appareil photo", label: "Photo", read: (text) => text.match(/\d+ Mpx/)?.[0] },
  { key: "Batterie", label: "Batterie", read: (text) => text.match(/\d+ h\b|\d[\d\s]*mAh/)?.[0] },
  // La prise de charge : « USB-C », « Lightning » (24/12, demande de Mehdi).
  { key: "Connecteur", label: "Prise", read: (text) => text.match(/USB-C|Lightning|micro-USB/i)?.[0] },
  // Un PC : à quoi il sert.
  { key: "Usage", label: "Usage", read: (text) => pickedUsages(text).map(({ label, tier }) => [usageShort(label), USAGE_TIERS.find((one) => one.slug === tier)?.short.toLowerCase()].filter(Boolean).join(" ")).join(" · ") },
];

// Un texte écrit autrement dans le Catalogue reste entier : on ne perd rien, il prend juste plus de place.
// `pc` : les lignes propres à un PC ; un téléphone a les siennes.
export const shortSpecs = (specs: [string, string][], name = "", laptop = false): ShortSpec[] =>
  SHORT.filter(({ pc }) => laptop || !pc).flatMap(({ key, label, only, read }) => {
    const text = specs.find(([name]) => name === key)?.[1];
    if (!text) return [];
    const found = read(text);
    if (only && !found) return [];
    const value = found || text;
    const maker = key === "Puce" ? value.match(CHIP_MAKERS)?.[1] : undefined;
    if (maker) return [{ key, label: maker, value: value.slice(maker.length + 1) }];
    // Sous les mégapixels d’un iPhone, son zoom à la place du mot « Photo » : l’icône le dit déjà.
    return [{ key, label: (key === "Appareil photo" && cameraZoom(name)) || label, value }];
  });
