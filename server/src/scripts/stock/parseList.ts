// La liste de stock du magasin : le fichier `modele-produits.csv` rempli par le gérant dans Excel (séparateur « ; »).
// Ce module lit et vérifie, sans toucher à la base : chaque ligne devient une ligne propre, ou une liste d'erreurs claires.
import type { Condition } from "../../generated/prisma/client.js";
import { defaultWarrantyMonths } from "../../modules/products/warranty.js";
import { ramOf } from "../../utils/deviceRam.js";
import { isFullRam, laptopRam } from "../../utils/laptopRam.js";
import { laptopMemoryOf } from "../fill-new/stockLaptops.js";
import type { DiagramMarks } from "../../modules/products/diagramMarks.js";
import { REFERENCE_PATTERN, SERIAL_PATTERN } from "../../modules/products/product.schema.js";
import { DRAWN, placeOf, type Point, spread } from "./places.js";
import { plain } from "./text.js";

export type DeviceKind = "phone" | "tablet" | "laptop";
export type Gift = { label: string; quantity: number };

export type AccessoryRow = {
  line: number;
  // Le type du Catalogue : Chargeurs, Coques…
  type: string;
  maker: string | null;
  name: string;
  options: Record<string, string>;
  compatible: string[];
  included: string[];
  warrantyMonths: number | null;
  reference: string | null;
  quantity: number;
  price: number;
  purchasePrice: number;
};

export type StockRow = {
  line: number;
  kind: DeviceKind;
  maker: string;
  model: string;
  // `null` : le modèle n'a qu'une couleur, sinon la ligne est refusée à l'écriture.
  color: string | null;
  options: Record<string, string>;
  condition: Condition;
  grade: number | null;
  batteryHealth: number | null;
  batteryHealthMax: number | null;
  replacedParts: string[];
  compatibleParts: string[];
  defects: string[];
  diagramMarks: DiagramMarks;
  limitations: string[];
  withBox: boolean | null;
  warrantyMonths: number;
  origin: string | null;
  included: string[];
  gifts: Gift[];
  // Une par appareil ; vide : le script les donne.
  references: string[];
  serialNumber: string | null;
  quantity: number;
  price: number;
  purchasePrice: number;
  details: string | null;
};
export type ParsedList = { rows: StockRow[]; accessories: AccessoryRow[]; errors: { line: number; message: string }[] };

const COLUMNS = {
  category: "Catégorie",
  brand: "Marque",
  model: "Modèle",
  color: "Couleur",
  ram: "RAM",
  storage: "Stockage",
  others: "Autres options",
  condition: "État",
  grade: "Note sur 10",
  battery: "Batterie",
  parts: "Pièces changées",
  defects: "Défauts",
  limitations: "Ne fonctionne pas",
  box: "Boîte",
  warranty: "Garantie",
  origin: "Pays d'origine",
  reference: "Référence",
  serial: "IMEI",
  quantity: "Quantité",
  price: "Prix de vente",
  purchasePrice: "Prix d'achat",
  gift: "Offert avec",
  details: "Détails",
  included: "Fourni avec",
  compatible: "Compatible avec",
} as const;
// Une ancienne liste n'a pas ces colonnes.
const OPTIONAL: string[] = ["included", "compatible"];
type Cells = Record<keyof typeof COLUMNS, string>;

const KINDS: [pattern: RegExp, kind: DeviceKind][] = [
  [/^(smartphone|telephone)/, "phone"],
  [/^tablette/, "tablet"],
  [/^(pc|ordinateur|laptop)/, "laptop"],
];

// La marque écrite par le magasin vers le fabricant de la base (`device_models.brand`).
const MAKERS: Record<string, string> = {
  apple: "Apple", iphone: "Apple", ipad: "Apple", macbook: "Apple",
  samsung: "Samsung", galaxy: "Samsung",
  xiaomi: "Xiaomi", poco: "Xiaomi", redmi: "Redmi",
  honor: "Honor", huawei: "Huawei", vivo: "Vivo", google: "Google", pixel: "Google", oppo: "Oppo", oneplus: "OnePlus",
  realme: "Realme", infinix: "Infinix", tecno: "Tecno",
  dell: "Dell", hp: "HP", lenovo: "Lenovo", asus: "Asus", acer: "Acer", msi: "MSI",
  gigabyte: "Gigabyte", toshiba: "Toshiba", microsoft: "Microsoft", surface: "Microsoft",
};

// Le nom du site : le magasin écrit « S24 Ultra », « Redmi Note 14 » chez Xiaomi ou « Note 14 » chez Redmi.
function siteName(maker: string, brand: string, model: string): { maker: string; model: string } {
  const name = model.replace(/\s+/g, " ").trim();
  const starts = (word: string) => plain(name).startsWith(word);
  if (maker === "Xiaomi" && starts("redmi")) return { maker: "Redmi", model: name };
  if (maker === "Redmi") return { maker, model: starts("redmi") ? name : `Redmi ${name}` };
  if (plain(brand) === "poco" && !starts("poco")) return { maker, model: `Poco ${name}` };
  if (maker === "Xiaomi" && /^\d/.test(name)) return { maker, model: `Xiaomi ${name}` };
  if (maker === "Samsung" && /^(s|a|m|z|note|tab)\s?(\d|fold|flip|s\d|a\d)/i.test(name)) return { maker, model: `Galaxy ${name}` };
  return { maker, model: name };
}

// « 256Go », « 256 GB » et « 1TB » s'écrivent « 256 Go » et « 1 To » sur le site.
const capacity = (text: string) => text.replace(/(\d)\s*(?:go|gb)\b/gi, "$1 Go").replace(/(\d)\s*(?:to|tb)\b/gi, "$1 To");

// Les options écrites « Clé : valeur » ; une valeur seule est reconnue quand elle ne laisse aucun doute.
const OPTION_KEYS: Record<string, string> = {
  sim: "SIM",
  processeur: "Processeur",
  "carte graphique": "Carte graphique",
  clavier: "Clavier",
  connectivite: "Connectivité",
  cycles: "Cycle de charge",
  "cycle de charge": "Cycle de charge",
};
const GUESSES: [pattern: RegExp, key: string][] = [
  [/^(double sim|une sim( \+ esim)?|esim uniquement)$/, "SIM"],
  [/^wi-?fi( \+ cellular)?$/, "Connectivité"],
  [/^(intel (core|celeron|pentium|xeon)|amd ryzen|apple m\d|qualcomm|snapdragon x)/, "Processeur"],
  [/^(nvidia|geforce|rtx|gtx|rx ?\d{4}|iris|arc|uhd|radeon|amd radeon|quadro|intel (graphics|uhd|iris|arc)|t\d{3,4} )/, "Carte graphique"],
  [/^(azerty|qwerty|qwertz)/, "Clavier"],
];

// Un CSV d'Excel : guillemets autour d'une cellule qui contient « ; » ou un saut de ligne, guillemet doublé à l'intérieur.
export function readCsv(text: string): string[][] {
  const rows: string[][] = [[]];
  let cell = "";
  let quoted = false;
  const source = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"' && cell === "") {
      quoted = true;
    } else if (char === ";" || char === "\n") {
      rows.at(-1)!.push(cell.trim());
      cell = "";
      if (char === "\n") rows.push([]);
    } else {
      cell += char;
    }
  }
  rows.at(-1)!.push(cell.trim());
  return rows;
}

// Une virgule suivie d'une espace, ou une barre, sépare deux valeurs : « 15,6 pouces » reste entier.
// Ce qui est entre crochets (l'endroit d'un défaut) n'est pas coupé.
const listOf = (text: string) => text.split(/(?:,\s+|\s*\/\s*)(?![^[]*\])/).map((item) => item.trim()).filter(Boolean);

// Un nombre entier d'une cellule, ou `null` ; illisible, il est signalé.
const numberReader = (cells: Cells, errors: string[]) => (key: keyof Cells, min: number, max: number): number | null => {
  const text = cells[key].replace(/[\s\u00a0\u202f]|DA$|%$|mois$/gi, "");
  if (!text) return null;
  const value = Number(text);
  if (!Number.isInteger(value) || value < min || value > max) {
    errors.push(`« ${COLUMNS[key]} » illisible : « ${cells[key]} » (un nombre entier de ${min} à ${max})`);
    return null;
  }
  return value;
};

function readPrices(cells: Cells, number: ReturnType<typeof numberReader>, errors: string[]) {
  for (const key of ["price", "purchasePrice"] as const) {
    if (!cells[key]) errors.push(`${COLUMNS[key]} manquant`);
  }
  // Les manques sont des erreurs : la ligne n'est alors jamais écrite avec ces zéros.
  return { price: number("price", 1, 10_000_000) ?? 0, purchasePrice: number("purchasePrice", 0, 10_000_000) ?? 0, quantity: number("quantity", 1, 1000) ?? 1 };
}

// « Chargeur 20 W x2 » : deux chargeurs offerts.
const giftsOf = (text: string): Gift[] =>
  listOf(text).map((item) => {
    const match = /^(.+?)\s+x\s?(\d)$/i.exec(item);
    return match ? { label: match[1], quantity: Number(match[2]) } : { label: item, quantity: 1 };
  });

// Les pièces ou les défauts d'une ligne, avec leur point sur le dessin. Un défaut que le dessin ne connaît pas et sans endroit
// n'y apparaîtrait pas : il est refusé.
function placed(items: string[], family: "parts" | "defects", kind: DeviceKind, taken: Point[], errors: string[]) {
  const labels: string[] = [];
  const marks: Record<string, Point> = {};
  for (const item of items) {
    const match = /^(.+?)\s*\[(.+)\]$/.exec(item);
    const written = (match?.[1] ?? item).trim();
    const drawn = DRAWN[kind][family].find((label) => plain(label) === plain(written));
    const label = drawn ?? written;
    if (labels.some((other) => plain(other) === plain(label))) {
      errors.push(`« ${label} » est écrit deux fois : donner un nom à chacun (« Rayure haute », « Rayure basse »)`);
      continue;
    }
    labels.push(label);
    if (!match) {
      if (!drawn) errors.push(`« ${label} » : dire où, entre crochets, par exemple « ${label} [écran haut droite] »`);
      continue;
    }
    const point = placeOf(kind, match[2]);
    if (!point) {
      errors.push(`Endroit non compris : « ${match[2]} » (par exemple « écran haut droite », « dos bas gauche », « cadre droite »)`);
    } else if (!(drawn && family === "parts")) {
      marks[label] = spread(point, taken);
      taken.push(marks[label]);
    }
  }
  return { labels, marks };
}

function parseAccessory(cells: Cells, line: number): { accessory: AccessoryRow } | { errors: string[] } {
  const errors: string[] = [];
  const number = numberReader(cells, errors);
  const type = cells.category.replace(/^[^:>]*[:>]?\s*/, "").trim();
  if (!type) errors.push("Accessoire sans type : écrire « Accessoires : Chargeurs », « Accessoires : Coques »…");
  if (!cells.model) errors.push("Nom de l'accessoire manquant (colonne « Modèle »)");
  if (!/^neuf/.test(plain(cells.condition))) errors.push("Un accessoire se vend neuf");
  for (const key of ["grade", "battery", "parts", "defects", "limitations", "box", "serial", "gift", "details", "ram", "storage"] as const) {
    if (cells[key]) errors.push(`« ${COLUMNS[key]} » ne concerne pas un accessoire`);
  }
  const options: Record<string, string> = {};
  for (const item of listOf(cells.others)) {
    const named = /^([^:]+?)\s*:\s*(.+)$/.exec(item);
    if (named) options[named[1]] = named[2];
    else errors.push(`Option non reconnue : « ${item} » (écrire par exemple « Longueur : 2 m »)`);
  }
  if (cells.color) options.Couleur = cells.color;
  const reference = cells.reference.toUpperCase() || null;
  if (reference && !REFERENCE_PATTERN.test(reference)) errors.push(`Référence refusée : « ${cells.reference} » (une seule par accessoire)`);
  const prices = readPrices(cells, number, errors);
  const warrantyMonths = number("warranty", 1, 36);
  if (errors.length > 0) return { errors };
  return {
    accessory: { line, type, maker: cells.brand || null, name: cells.model, options, compatible: listOf(cells.compatible), included: listOf(cells.included), warrantyMonths, reference, ...prices },
  };
}

function parseRow(cells: Cells, line: number): { row: StockRow } | { errors: string[] } {
  const errors: string[] = [];
  const number = numberReader(cells, errors);

  const kind = KINDS.find(([pattern]) => pattern.test(plain(cells.category)))?.[1];
  if (!kind) errors.push(`Catégorie non prise en charge : « ${cells.category} » (smartphone, tablette, PC portable ou accessoire)`);
  const maker = MAKERS[plain(cells.brand)];
  if (!maker) errors.push(`Marque inconnue : « ${cells.brand} »`);
  if (!cells.model) errors.push("Modèle manquant");

  const state = plain(cells.condition);
  const condition: Condition | null = /^neuf/.test(state) ? "new" : /^occasion/.test(state) ? "refurbished" : null;
  if (!condition) errors.push(`État illisible : « ${cells.condition} » (neuf ou occasion)`);

  const prices = readPrices(cells, number, errors);
  const { quantity } = prices;
  if (!cells.storage) errors.push("Stockage manquant");
  if (kind === "laptop" && !cells.ram) errors.push("RAM manquante");
  if (cells.compatible) errors.push("« Compatible avec » ne concerne que les accessoires");

  const options: Record<string, string> = {};
  let ram = cells.ram && capacity(cells.ram);
  const storage = cells.storage && capacity(cells.storage);
  // Celle d'un téléphone est fixée par le modèle : la liste n'a pas à la donner, et ne peut pas la contredire.
  const model = maker ? siteName(maker, cells.brand, cells.model).model : cells.model;
  const fixedRam = kind === "laptop" ? null : ramOf(model, storage);
  // Un PC dit la taille, le type et la vitesse. La taille suffit quand le modèle est déjà relevé.
  if (kind === "laptop" && ram) {
    ram = laptopRam(ram);
    const memory = laptopMemoryOf(model);
    if (/^\d+ Go$/.test(ram) && memory) ram = `${ram} ${memory}`;
    if (!isFullRam(ram)) errors.push(`RAM « ${ram} » : écrire aussi le type et la vitesse (« 16 Go DDR5 5600 MHz »)`);
  }
  if (ram && fixedRam && ram !== fixedRam) errors.push(`RAM « ${ram} » : ce modèle a ${fixedRam}`);
  if (ram || fixedRam) options.RAM = ram || fixedRam!;
  if (storage) options.Stockage = storage;
  for (const item of listOf(cells.others)) {
    const named = /^([^:]+?)\s*:\s*(.+)$/.exec(item);
    const key = named ? OPTION_KEYS[plain(named[1])] : GUESSES.find(([pattern]) => pattern.test(plain(item)))?.[1];
    if (key) options[key] = named ? named[2] : item;
    else errors.push(`Option non reconnue : « ${item} » (écrire par exemple « Processeur : Intel Core i5-1335U »)`);
  }

  // Une pièce changée dit toujours si elle est d'origine : le client doit le savoir, le script ne le suppose pas.
  const parts: string[] = [];
  const compatible: string[] = [];
  for (const item of listOf(cells.parts)) {
    const match = /^(.+?)\s*\((?:d')?(origine|compatible)\)\s*(\[.+\])?$/i.exec(item);
    if (!match) {
      errors.push(`Pièce changée « ${item} » : préciser « (origine) » ou « (compatible) »`);
      continue;
    }
    parts.push(`${match[1]}${match[3] ?? ""}`);
    if (match[2].toLowerCase() === "compatible") compatible.push(plain(match[1]));
  }
  const taken: Point[] = [];
  const replaced = placed(parts, "parts", kind ?? "phone", taken, errors);
  const defects = placed(listOf(cells.defects), "defects", kind ?? "phone", taken, errors);
  const replacedParts = replaced.labels;
  const compatibleParts = replacedParts.filter((label) => compatible.includes(plain(label)));

  // « 86 à 94 % » : un lot d'appareils identiques, chacun avec sa batterie.
  const range = /^(\d+)\s*%?\s*(?:à|a|-)\s*(\d+)\s*%?$/i.exec(cells.battery);
  const batteryHealth = range ? Number(range[1]) : number("battery", 0, 100);
  const batteryHealthMax = range ? Number(range[2]) : null;
  if (range && !(Number(range[1]) < Number(range[2]) && Number(range[2]) <= 100)) errors.push(`« Batterie » illisible : « ${cells.battery} » (du plus petit au plus grand)`);

  const box = plain(cells.box);
  if (box && box !== "oui" && box !== "non") errors.push(`Boîte illisible : « ${cells.box} » (oui ou non)`);

  const references = cells.reference.toUpperCase().split(/[\s,/]+/).filter(Boolean);
  for (const reference of references) {
    if (!REFERENCE_PATTERN.test(reference)) errors.push(`Référence refusée : « ${reference} » (lettres, chiffres et tirets, 20 au plus)`);
  }
  if (new Set(references).size < references.length) errors.push("La même référence est écrite deux fois sur la ligne");
  if (references.length > 0 && references.length !== quantity && !(condition === "new" && references.length === 1)) {
    errors.push(`${references.length} référence(s) pour ${quantity} appareils : en écrire une par appareil, ou aucune`);
  }
  const serialNumber = cells.serial.toUpperCase().replace(/[\s-]/g, "") || null;
  if (serialNumber && !SERIAL_PATTERN.test(serialNumber)) errors.push(`IMEI ou n° de série refusé : « ${cells.serial} »`);
  if (serialNumber && quantity > 1) errors.push("Un IMEI désigne un seul appareil : une ligne par IMEI, quantité 1");
  if (condition === "refurbished") {
    if (!box) errors.push("Dire si l'occasion a sa boîte (oui ou non)");
    if (kind !== "laptop" && !cells.battery) errors.push("Batterie manquante");
  }
  const gifts = giftsOf(cells.gift);
  if (gifts.length > 5 || gifts.some((gift) => gift.quantity < 1 || gift.quantity > 5)) errors.push("« Offert avec » : 5 articles au plus, 5 de chaque au plus");

  const row = {
    line,
    kind,
    ...(maker ? siteName(maker, cells.brand, cells.model) : { maker, model: cells.model }),
    color: cells.color || null,
    options,
    condition,
    grade: number("grade", 1, 10),
    batteryHealth,
    batteryHealthMax,
    replacedParts,
    compatibleParts,
    defects: defects.labels,
    diagramMarks: { parts: replaced.marks, defects: defects.marks },
    limitations: listOf(cells.limitations),
    withBox: box ? box === "oui" : null,
    // Non écrite : la durée fixe du magasin.
    warrantyMonths: number("warranty", 1, 36) ?? (kind && condition && defaultWarrantyMonths(kind, condition)),
    origin: cells.origin || null,
    included: listOf(cells.included),
    gifts,
    references,
    serialNumber,
    ...prices,
    details: cells.details || null,
  };
  // Un neuf scellé n'a pas de fiche d'état : une donnée d'occasion dessus est une erreur de saisie, pas une donnée à jeter.
  if (
    condition === "new" &&
    (row.grade !== null || row.batteryHealth !== null || row.details || serialNumber || row.withBox === false ||
      replacedParts.length + row.defects.length + row.limitations.length > 0)
  ) {
    errors.push("Un neuf scellé n'a ni note, ni batterie, ni défaut, ni pièce changée, ni IMEI, ni détails");
  }
  if (condition === "new") row.withBox = null;
  return errors.length > 0 ? { errors } : { row: row as StockRow };
}

export function parseStockList(text: string): ParsedList {
  const [header = [], ...lines] = readCsv(text);
  // Une colonne est reconnue à son début : « Batterie (%) » est « Batterie ». L'ordre des colonnes est libre.
  const keys = Object.keys(COLUMNS) as (keyof Cells)[];
  const at = Object.fromEntries(
    keys.map((key) => [key, header.findIndex((title) => plain(title).startsWith(plain(COLUMNS[key])))]),
  ) as Record<keyof Cells, number>;
  const missing = keys.filter((key) => at[key] === -1 && !OPTIONAL.includes(key));
  if (missing.length > 0) {
    throw new Error(`Colonnes absentes de la liste : ${missing.map((key) => COLUMNS[key]).join(", ")}`);
  }

  const list: ParsedList = { rows: [], accessories: [], errors: [] };
  const seen = new Map<string, number>();
  lines.forEach((values, index) => {
    if (values.every((value) => value === "")) return;
    const line = index + 2;
    const cells = Object.fromEntries(keys.map((key) => [key, values[at[key]] ?? ""])) as Cells;
    const result = /^accessoire/.test(plain(cells.category)) ? parseAccessory(cells, line) : parseRow(cells, line);
    if ("errors" in result) {
      list.errors.push(...result.errors.map((message) => ({ line, message })));
      return;
    }
    const codes = "row" in result ? [...result.row.references, result.row.serialNumber] : [result.accessory.reference];
    for (const code of codes) {
      if (!code) continue;
      if (seen.has(code)) list.errors.push({ line, message: `« ${code} » est déjà à la ligne ${seen.get(code)}` });
      else seen.set(code, line);
    }
    if ("row" in result) list.rows.push(result.row);
    else list.accessories.push(result.accessory);
  });
  return list;
}
