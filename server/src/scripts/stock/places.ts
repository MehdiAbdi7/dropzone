// L'endroit d'un défaut ou d'une pièce, écrit par le magasin entre crochets (« Rayure [écran haut droite] »), vers son point sur le
// dessin de l'appareil. Le dessin est dans client/src/features/shop/diagramShapes.ts : un test compare les deux copies.
import { plain } from "./text.js";

export type Point = { x: number; y: number };
type DrawnKind = "phone" | "tablet" | "laptop";
type Box = [x: number, y: number, w: number, h: number];

// Les zones de chaque dessin, dans son repère de 220 sur 200.
export const BOXES: Record<DrawnKind, Record<string, Box>> = {
  phone: { screen: [16, 16, 78, 168], back: [126, 16, 78, 168], rearCamera: [130, 20, 36, 36], port: [47, 187, 16, 4], speaker: [45, 11, 20, 3], battery: [140, 68, 50, 92] },
  tablet: { screen: [12, 41, 86, 118], back: [121, 40, 88, 120], rearCamera: [124, 43, 20, 20], port: [47, 162, 16, 3], speaker: [7, 92, 2.5, 16], battery: [138, 70, 54, 70] },
  laptop: { lid: [40, 8, 140, 96], screen: [48, 16, 124, 80], keyboard: [42, 116, 136, 34], trackpad: [88, 156, 44, 26], battery: [140, 158, 34, 22] },
};
// Ce que le dessin ne remplit pas : le bord de l'appareil, le repose-poignets, la charnière.
const EDGES: Record<DrawnKind, Record<string, Box>> = {
  phone: { frame: [10, 10, 90, 180] },
  tablet: { frame: [6, 36, 98, 129] },
  laptop: { frame: [40, 8, 140, 96], palmRest: [42, 154, 136, 30], hinge: [42, 106, 136, 7] },
};

// Le mot du magasin vers la zone ; le premier trouvé gagne (« caméra avant » avant « caméra »).
const WORDS: [pattern: RegExp, zone: string][] = [
  [/repose-?poignets?|poignets?/, "palmRest"],
  [/pave tactile|trackpad/, "trackpad"],
  [/clavier/, "keyboard"],
  [/charnieres?/, "hinge"],
  [/capot/, "lid"],
  [/haut-?parleur/, "speaker"],
  [/connecteur|prise/, "port"],
  [/cameras?/, "rearCamera"],
  [/batterie/, "battery"],
  [/cadre|contour|tranche|bord/, "frame"],
  [/ecran|face avant|vitre/, "screen"],
  [/dos|arriere/, "back"],
];

// Les valeurs que le dessin place déjà tout seul (diagramZones.ts) : l'endroit y est facultatif.
const PHONE_PARTS = ["Écran", "Afficheur", "Batterie", "Caméra arrière", "Caméra avant", "Cache arrière", "Haut-parleur", "Connecteur de charge"];
const PHONE_DEFECTS = ["Cache arrière fissuré", "Rayures légères sur l'écran", "Rayures sur le cadre", "Coins marqués", "Pixel mort"];
export const DRAWN: Record<DrawnKind, { parts: string[]; defects: string[] }> = {
  phone: { parts: PHONE_PARTS, defects: PHONE_DEFECTS },
  tablet: { parts: PHONE_PARTS, defects: PHONE_DEFECTS },
  laptop: {
    parts: ["Écran", "Afficheur", "Batterie", "Clavier", "Pavé tactile"],
    defects: ["Rayures légères sur l'écran", "Coins marqués", "Pixel mort", "Usure du repose-poignets"],
  },
};

// `null` : l'endroit n'est pas compris.
export function placeOf(kind: DrawnKind, place: string): Point | null {
  const text = plain(place);
  const found = WORDS.find(([pattern]) => pattern.test(text));
  if (!found) return null;
  const zone = found[1];
  const edge = EDGES[kind][zone];
  const box = edge ?? BOXES[kind][zone];
  if (!box) return null;
  // Le mot de la zone est retiré : « haut-parleur » ne veut pas dire « en haut ».
  const rest = text.replace(found[0], " ");
  const across = /gauche/.test(rest) ? -1 : /droite?/.test(rest) ? 1 : 0;
  const down = /haut/.test(rest) ? -1 : /bas\b/.test(rest) ? 1 : 0;
  // Sur le bord, un point sans côté n'est nulle part.
  if (zone === "frame" && across === 0 && down === 0) return null;
  const reach = zone === "frame" ? 0.5 : 0.36;
  const [x, y, w, h] = box;
  const round = (value: number) => Math.round(value * 10) / 10;
  return { x: round(x + w * (0.5 + across * reach)), y: round(y + h * (0.5 + down * reach)) };
}

// Deux défauts au même endroit : le second se décale, sinon son point cacherait le premier.
export function spread(point: Point, taken: Point[]): Point {
  let { x } = point;
  const step = point.x > 110 ? -9 : 9;
  while (taken.some((other) => Math.hypot(other.x - x, other.y - point.y) < 8) && x + step > 0 && x + step < 220) x += step;
  return { x, y: point.y };
}
