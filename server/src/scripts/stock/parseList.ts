// La liste de stock du magasin : le fichier `modele-produits.csv` rempli par le gérant dans Excel (séparateur « ; »).
// Ce module lit et vérifie, sans toucher à la base : chaque ligne devient une ligne propre, ou une liste d'erreurs claires.
import type { Condition } from "../../generated/prisma/client.js";
import { REFERENCE_PATTERN, SERIAL_PATTERN } from "../../modules/products/product.schema.js";

export type DeviceKind = "phone" | "tablet" | "laptop";

export type StockRow = {
  line: number;
  kind: DeviceKind;
  maker: string;
  model: string;
  color: string | null;
  options: Record<string, string>;
  condition: Condition;
  grade: number | null;
  batteryHealth: number | null;
  replacedParts: string[];
  compatibleParts: string[];
  defects: string[];
  limitations: string[];
  withBox: boolean | null;
  warrantyMonths: number | null;
  origin: string | null;
  reference: string | null;
  serialNumber: string | null;
  quantity: number;
  price: number;
  purchasePrice: number | null;
  details: string | null;
};
export type ParsedList = { rows: StockRow[]; errors: { line: number; message: string }[] };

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
} as const;
type Cells = Record<keyof typeof COLUMNS, string>;

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’`]/g, "'")
    .trim()
    .toLowerCase();

const KINDS: [pattern: RegExp, kind: DeviceKind][] = [
  [/^(smartphone|telephone)/, "phone"],
  [/^tablette/, "tablet"],
  [/^(pc|ordinateur|laptop)/, "laptop"],
];

// La marque écrite par le magasin vers le fabricant de la base (`device_models.brand`).
const MAKERS: Record<string, string> = {
  apple: "Apple", iphone: "Apple", ipad: "Apple", macbook: "Apple",
  samsung: "Samsung", galaxy: "Samsung",
  xiaomi: "Xiaomi", redmi: "Xiaomi", poco: "Xiaomi",
  honor: "Honor", huawei: "Huawei", vivo: "Vivo", google: "Google",
  dell: "Dell", hp: "HP", lenovo: "Lenovo", asus: "Asus", acer: "Acer", msi: "MSI",
  gigabyte: "Gigabyte", toshiba: "Toshiba", microsoft: "Microsoft", surface: "Microsoft",
};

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
  [/^(rtx|gtx|iris|arc|uhd|radeon|quadro|intel graphics|intel uhd|t\d{3,4} )/, "Carte graphique"],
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
const listOf = (text: string) => text.split(/,\s+|\s*\/\s*/).map((item) => item.trim()).filter(Boolean);

function parseRow(cells: Cells, line: number): { row: StockRow } | { errors: string[] } {
  const errors: string[] = [];
  const number = (key: keyof Cells, min: number, max: number): number | null => {
    const text = cells[key].replace(/[\s\u00a0\u202f]|DA$|%$|mois$/gi, "");
    if (!text) return null;
    const value = Number(text);
    if (!Number.isInteger(value) || value < min || value > max) {
      errors.push(`« ${COLUMNS[key]} » illisible : « ${cells[key]} » (un nombre entier de ${min} à ${max})`);
      return null;
    }
    return value;
  };

  const kind = KINDS.find(([pattern]) => pattern.test(plain(cells.category)))?.[1];
  if (!kind) errors.push(`Catégorie non prise en charge : « ${cells.category} » (smartphone, tablette ou PC portable)`);
  const maker = MAKERS[plain(cells.brand)];
  if (!maker) errors.push(`Marque inconnue : « ${cells.brand} »`);
  if (!cells.model) errors.push("Modèle manquant");

  const state = plain(cells.condition);
  const condition: Condition | null = /^neuf/.test(state) ? "new" : /^occasion/.test(state) ? "refurbished" : null;
  if (!condition) errors.push(`État illisible : « ${cells.condition} » (neuf ou occasion)`);

  const price = number("price", 1, 10_000_000);
  if (!cells.price) errors.push("Prix de vente manquant");
  const quantity = number("quantity", 1, 100) ?? 1;

  const options: Record<string, string> = {};
  if (cells.ram) options.RAM = cells.ram;
  if (cells.storage) options.Stockage = cells.storage;
  for (const item of listOf(cells.others)) {
    const named = /^([^:]+?)\s*:\s*(.+)$/.exec(item);
    const key = named ? OPTION_KEYS[plain(named[1])] : GUESSES.find(([pattern]) => pattern.test(plain(item)))?.[1];
    if (key) options[key] = named ? named[2] : item;
    else errors.push(`Option non reconnue : « ${item} » (écrire par exemple « Processeur : Intel Core i5-1335U »)`);
  }

  // Une pièce changée dit toujours si elle est d'origine : le client doit le savoir, le script ne le suppose pas.
  const replacedParts: string[] = [];
  const compatibleParts: string[] = [];
  for (const item of listOf(cells.parts)) {
    const match = /^(.+?)\s*\((?:d')?(origine|compatible)\)$/i.exec(item);
    if (!match) {
      errors.push(`Pièce changée « ${item} » : préciser « (origine) » ou « (compatible) »`);
      continue;
    }
    replacedParts.push(match[1]);
    if (match[2].toLowerCase() === "compatible") compatibleParts.push(match[1]);
  }

  const box = plain(cells.box);
  if (box && box !== "oui" && box !== "non") errors.push(`Boîte illisible : « ${cells.box} » (oui ou non)`);

  const reference = cells.reference.toUpperCase() || null;
  if (reference && !REFERENCE_PATTERN.test(reference)) errors.push(`Référence refusée : « ${cells.reference} » (lettres, chiffres et tirets, 20 au plus)`);
  const serialNumber = cells.serial.toUpperCase().replace(/[\s-]/g, "") || null;
  if (serialNumber && !SERIAL_PATTERN.test(serialNumber)) errors.push(`IMEI ou n° de série refusé : « ${cells.serial} »`);
  if (condition === "refurbished" && quantity > 1 && (reference || serialNumber)) {
    errors.push("Une référence ou un IMEI désigne un seul appareil : une ligne par occasion, quantité 1");
  }
  if (cells.gift) errors.push("« Offert avec » n'est pas pris en charge : à ajouter dans le back-office");

  const row = {
    line,
    kind,
    maker,
    model: cells.model,
    color: cells.color || null,
    options,
    condition,
    grade: number("grade", 1, 10),
    batteryHealth: number("battery", 0, 100),
    replacedParts,
    compatibleParts,
    defects: listOf(cells.defects),
    limitations: listOf(cells.limitations),
    withBox: box ? box === "oui" : null,
    warrantyMonths: number("warranty", 1, 36),
    origin: cells.origin || null,
    reference,
    serialNumber,
    quantity,
    price,
    purchasePrice: number("purchasePrice", 0, 10_000_000),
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
  const missing = keys.filter((key) => at[key] === -1);
  if (missing.length > 0) {
    throw new Error(`Colonnes absentes de la liste : ${missing.map((key) => COLUMNS[key]).join(", ")}`);
  }

  const list: ParsedList = { rows: [], errors: [] };
  const seen = new Map<string, number>();
  lines.forEach((values, index) => {
    if (values.every((value) => value === "")) return;
    const line = index + 2;
    const cells = Object.fromEntries(keys.map((key) => [key, values[at[key]] ?? ""])) as Cells;
    const result = parseRow(cells, line);
    if ("errors" in result) {
      list.errors.push(...result.errors.map((message) => ({ line, message })));
      return;
    }
    for (const code of [result.row.reference, result.row.serialNumber]) {
      if (!code) continue;
      if (seen.has(code)) list.errors.push({ line, message: `« ${code} » est déjà à la ligne ${seen.get(code)}` });
      else seen.set(code, line);
    }
    list.rows.push(result.row);
  });
  return list;
}
