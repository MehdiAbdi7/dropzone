// La RAM d'un PC s'écrit toujours en entier : la taille, le type et la vitesse (01/01, demande de Mehdi : « 32 Go » ne suffit pas).
// Les valeurs qui existent vraiment sur des PC portables, proposées dans la liste « RAM » du back-office. Un Mac a sa mémoire à part.
const SIZES: [string, number[]][] = [
  ["DDR4 3200 MHz", [4, 8, 12, 16, 20, 24, 32, 40, 64]],
  ["DDR4 2933 MHz", [8, 16, 32, 64]],
  ["DDR4 2666 MHz", [4, 8, 16, 32, 64]],
  ["DDR4 2400 MHz", [4, 8, 16, 32]],
  ["DDR4 2133 MHz", [4, 8, 16, 32]],
  ["DDR5 4800 MHz", [8, 16, 32, 64]],
  ["DDR5 5200 MHz", [8, 16, 32, 64]],
  ["DDR5 5600 MHz", [8, 16, 24, 32, 48, 64, 96]],
  ["DDR5 6400 MHz", [16, 32, 64]],
  ["LPDDR4X 3733 MHz", [8, 16]],
  ["LPDDR4X 4266 MHz", [8, 16, 32]],
  ["LPDDR5 4800 MHz", [8, 16, 32]],
  ["LPDDR5 5200 MHz", [8, 16, 32]],
  ["LPDDR5 6400 MHz", [8, 16, 32, 64]],
  ["LPDDR5X 6400 MHz", [16, 32]],
  ["LPDDR5X 7467 MHz", [16, 32, 64]],
  ["LPDDR5X 8448 MHz", [16, 32, 64]],
  ["LPDDR5X 8533 MHz", [16, 32]],
  ["DDR3L 1600 MHz", [4, 8, 16]],
  ["mémoire unifiée", [8, 16, 18, 24, 32, 36, 48, 64, 96, 128]],
];

// Rangées par taille, puis par type : on cherche « 16 Go », puis le DDR.
export const LAPTOP_RAM = SIZES.flatMap(([type, sizes]) => sizes.map((size) => ({ size, label: `${size} Go ${type}` })))
  .sort((a, b) => a.size - b.size)
  .map(({ label }) => label);

// « 32Go DDR5 5600 MT/s » s'écrit « 32 Go DDR5 5600 MHz ».
export const laptopRam = (text: string) =>
  text
    .replace(/\s+/g, " ")
    .trim()
    .replace(/(\d)\s*(?:go|gb)\b/i, "$1 Go")
    .replace(/\b(?:lp)?ddr\d[xl]?/i, (type) => type.toUpperCase())
    .replace(/(DDR\d[XL]?)[ -]?(\d{4})(?:\s*(?:mhz|mt\/s))?$/i, "$1 $2 MHz")
    .replace(/m[ée]moire unifi[ée]e/i, "mémoire unifiée")
    .replace(/DDR4 2667 MHz$/, "DDR4 2666 MHz");

export const isFullRam = (text = "") => /^\d+ Go (?:(?:LP)?DDR\d[XL]? \d{4} MHz|mémoire unifiée)$/.test(text);
