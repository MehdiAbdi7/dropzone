// La fiche technique détaillée des PC portables (29/11, demande de Mehdi : « tout ce qu'il y a dans une annonce Instagram, pour chaque PC »).
//
// Méthode : on ne tape pas 101 fiches à la main. Chaque fait vient d'une table qu'on lit avec la configuration du PC :
//   - CPUS : ce que dit le fabricant d'un processeur (cœurs, threads, fréquence maximale, cache), le même pour tous les PC qui l'ont ;
//   - GPUS : la mémoire d'une carte graphique dédiée ;
//   - FAMILIES : ce qui dépend de la gamme du PC (ports, Wi-Fi, clavier), reconnue par le début de son nom.
// Règle : un fait dont on n'est pas sûr n'est PAS écrit (la ligne n'apparaît pas sur la fiche) plutôt qu'inventé. Les fiches des
// PC déjà en base ne perdent rien : le script « fill:new » n'ajoute que les caractéristiques qui manquent.
// Les ports et le Wi-Fi sont ceux de la gamme, pas de l'exemplaire : à vérifier sur la machine avant de la vendre.

type Cpu = { cores: string; boost: string; cache: string; igpu: string; memory?: string };

// « 8 cœurs / 16 threads, jusqu'à 4,6 GHz, 24 Mo de cache » : cores = « 8 cœurs / 16 threads », ou « 10 cœurs (2P + 8E) / 12 threads ».
const CPUS: Record<string, Cpu> = {
  // Intel, 7e et 8e génération
  "Intel Core i7-7700HQ": { cores: "4 cœurs / 8 threads", boost: "3,8", cache: "6", igpu: "Intel HD Graphics 630" },
  "Intel Core i5-8350U": { cores: "4 cœurs / 8 threads", boost: "3,6", cache: "6", igpu: "Intel UHD Graphics 620" },
  // Intel, 10e génération
  "Intel Core i5-10310U": { cores: "4 cœurs / 8 threads", boost: "4,4", cache: "6", igpu: "Intel UHD Graphics" },
  "Intel Core i7-10750H": { cores: "6 cœurs / 12 threads", boost: "5,0", cache: "12", igpu: "Intel UHD Graphics" },
  "Intel Core i7-10850H": { cores: "6 cœurs / 12 threads", boost: "5,1", cache: "12", igpu: "Intel UHD Graphics" },
  // Intel, 11e génération
  "Intel Core i5-1135G7": { cores: "4 cœurs / 8 threads", boost: "4,2", cache: "8", igpu: "Intel Iris Xe Graphics" },
  "Intel Core i5-1145G7": { cores: "4 cœurs / 8 threads", boost: "4,4", cache: "8", igpu: "Intel Iris Xe Graphics" },
  "Intel Core i7-1165G7": { cores: "4 cœurs / 8 threads", boost: "4,7", cache: "12", igpu: "Intel Iris Xe Graphics" },
  "Intel Core i7-1185G7": { cores: "4 cœurs / 8 threads", boost: "4,8", cache: "12", igpu: "Intel Iris Xe Graphics" },
  "Intel Core i7-11800H": { cores: "8 cœurs / 16 threads", boost: "4,6", cache: "24", igpu: "Intel UHD Graphics", memory: "DDR4" },
  // Intel, 12e génération
  "Intel Core i3-1215U": { cores: "6 cœurs (2P + 4E) / 8 threads", boost: "4,4", cache: "10", igpu: "Intel UHD Graphics" },
  "Intel Core i5-1235U": { cores: "10 cœurs (2P + 8E) / 12 threads", boost: "4,4", cache: "12", igpu: "Intel Iris Xe Graphics" },
  "Intel Core i5-1245U": { cores: "10 cœurs (2P + 8E) / 12 threads", boost: "4,4", cache: "12", igpu: "Intel Iris Xe Graphics" },
  "Intel Core i5-1240P": { cores: "12 cœurs (4P + 8E) / 16 threads", boost: "4,4", cache: "12", igpu: "Intel Iris Xe Graphics" },
  "Intel Core i7-1255U": { cores: "10 cœurs (2P + 8E) / 12 threads", boost: "4,7", cache: "12", igpu: "Intel Iris Xe Graphics" },
  "Intel Core i7-1260P": { cores: "12 cœurs (4P + 8E) / 16 threads", boost: "4,7", cache: "18", igpu: "Intel Iris Xe Graphics" },
  "Intel Core i5-12450H": { cores: "8 cœurs (4P + 4E) / 12 threads", boost: "4,4", cache: "12", igpu: "Intel UHD Graphics" },
  "Intel Core i5-12500H": { cores: "12 cœurs (4P + 8E) / 16 threads", boost: "4,5", cache: "18", igpu: "Intel Iris Xe Graphics" },
  "Intel Core i5-12450HX": { cores: "8 cœurs (4P + 4E) / 12 threads", boost: "4,4", cache: "12", igpu: "Intel UHD Graphics" },
  // Intel, 13e et 14e génération
  "Intel Core i5-1335U": { cores: "10 cœurs (2P + 8E) / 12 threads", boost: "4,6", cache: "12", igpu: "Intel Iris Xe Graphics" },
  "Intel Core i7-1355U": { cores: "10 cœurs (2P + 8E) / 12 threads", boost: "5,0", cache: "12", igpu: "Intel Iris Xe Graphics" },
  "Intel Core i7-1365U": { cores: "10 cœurs (2P + 8E) / 12 threads", boost: "5,2", cache: "12", igpu: "Intel Iris Xe Graphics" },
  "Intel Core i5-13420H": { cores: "8 cœurs (4P + 4E) / 12 threads", boost: "4,6", cache: "12", igpu: "Intel UHD Graphics" },
  "Intel Core i5-13500H": { cores: "12 cœurs (4P + 8E) / 16 threads", boost: "4,7", cache: "18", igpu: "Intel Iris Xe Graphics" },
  "Intel Core i7-13620H": { cores: "10 cœurs (6P + 4E) / 16 threads", boost: "4,9", cache: "24", igpu: "Intel UHD Graphics" },
  "Intel Core i7-13650HX": { cores: "14 cœurs (6P + 8E) / 20 threads", boost: "4,9", cache: "24", igpu: "Intel UHD Graphics" },
  "Intel Core i7-13700H": { cores: "14 cœurs (6P + 8E) / 20 threads", boost: "5,0", cache: "24", igpu: "Intel Iris Xe Graphics" },
  "Intel Core i7-14650HX": { cores: "16 cœurs (8P + 8E) / 24 threads", boost: "5,2", cache: "30", igpu: "Intel UHD Graphics", memory: "DDR5" },
  // Intel Core Ultra et Core série 1
  "Intel Core 5 120U": { cores: "10 cœurs (2P + 8E) / 12 threads", boost: "5,0", cache: "12", igpu: "Intel Graphics" },
  "Intel Core 7 240H": { cores: "10 cœurs (6P + 4E) / 16 threads", boost: "5,2", cache: "24", igpu: "Intel Graphics" },
  "Intel Core Ultra 5 125U": { cores: "12 cœurs (2P + 8E + 2LP-E) / 14 threads", boost: "4,3", cache: "12", igpu: "Intel Graphics" },
  "Intel Core Ultra 5 135U": { cores: "12 cœurs (2P + 8E + 2LP-E) / 14 threads", boost: "4,4", cache: "12", igpu: "Intel Graphics" },
  "Intel Core Ultra 7 155U": { cores: "12 cœurs (2P + 8E + 2LP-E) / 14 threads", boost: "4,8", cache: "12", igpu: "Intel Graphics" },
  "Intel Core Ultra 7 165U": { cores: "12 cœurs (2P + 8E + 2LP-E) / 14 threads", boost: "4,9", cache: "12", igpu: "Intel Graphics" },
  "Intel Core Ultra 7 155H": { cores: "16 cœurs (6P + 8E + 2LP-E) / 22 threads", boost: "4,8", cache: "24", igpu: "Intel Arc Graphics" },
  "Intel Core Ultra 5 255U": { cores: "12 cœurs (2P + 8E + 2LP-E) / 14 threads", boost: "5,2", cache: "12", igpu: "Intel Graphics" },
  "Intel Core Ultra 7 255H": { cores: "16 cœurs (6P + 8E + 2LP-E) / 16 threads", boost: "5,1", cache: "24", igpu: "Intel Arc Graphics" },
  // Intel Celeron
  "Intel Celeron N4500": { cores: "2 cœurs / 2 threads", boost: "2,8", cache: "4", igpu: "Intel UHD Graphics" },
  // AMD Ryzen
  "AMD Ryzen 5 5600H": { cores: "6 cœurs / 12 threads", boost: "4,2", cache: "16", igpu: "AMD Radeon Graphics", memory: "DDR4" },
  "AMD Ryzen 7 5800H": { cores: "8 cœurs / 16 threads", boost: "4,4", cache: "16", igpu: "AMD Radeon Graphics", memory: "DDR4" },
  "AMD Ryzen 9 5900HX": { cores: "8 cœurs / 16 threads", boost: "4,6", cache: "16", igpu: "AMD Radeon Graphics", memory: "DDR4" },
  "AMD Ryzen 9 4900HS": { cores: "8 cœurs / 16 threads", boost: "4,3", cache: "8", igpu: "AMD Radeon Graphics", memory: "DDR4" },
  "AMD Ryzen 5 6600H": { cores: "6 cœurs / 12 threads", boost: "4,5", cache: "16", igpu: "AMD Radeon 660M", memory: "DDR5" },
  "AMD Ryzen 7 6800H": { cores: "8 cœurs / 16 threads", boost: "4,7", cache: "16", igpu: "AMD Radeon 680M", memory: "DDR5" },
  "AMD Ryzen 5 PRO 6650U": { cores: "6 cœurs / 12 threads", boost: "4,5", cache: "16", igpu: "AMD Radeon 660M" },
  "AMD Ryzen 5 PRO 7535U": { cores: "6 cœurs / 12 threads", boost: "4,5", cache: "16", igpu: "AMD Radeon 660M" },
  "AMD Ryzen 5 7535U": { cores: "6 cœurs / 12 threads", boost: "4,5", cache: "16", igpu: "AMD Radeon 660M" },
  "AMD Ryzen 5 7530U": { cores: "6 cœurs / 12 threads", boost: "4,5", cache: "16", igpu: "AMD Radeon Graphics" },
  "AMD Ryzen 7 7735U": { cores: "8 cœurs / 16 threads", boost: "4,75", cache: "16", igpu: "AMD Radeon 680M" },
  "AMD Ryzen 7 PRO 7840U": { cores: "8 cœurs / 16 threads", boost: "5,1", cache: "16", igpu: "AMD Radeon 780M" },
  "AMD Ryzen 7 7840HS": { cores: "8 cœurs / 16 threads", boost: "5,1", cache: "16", igpu: "AMD Radeon 780M", memory: "DDR5" },
  "AMD Ryzen 7 250": { cores: "8 cœurs / 16 threads", boost: "5,1", cache: "16", igpu: "AMD Radeon 780M" },
  // En stock au magasin (01/01)
  "Intel Core i7-8665U": { cores: "4 cœurs / 8 threads", boost: "4,8", cache: "8", igpu: "Intel UHD Graphics 620" },
  "Intel Core i5-10210U": { cores: "4 cœurs / 8 threads", boost: "4,2", cache: "6", igpu: "Intel UHD Graphics" },
  "Intel Core i5-10500H": { cores: "6 cœurs / 12 threads", boost: "4,5", cache: "12", igpu: "Intel UHD Graphics" },
  "Intel Core i7-10870H": { cores: "8 cœurs / 16 threads", boost: "5,0", cache: "16", igpu: "Intel UHD Graphics" },
  "Intel Core i5-11400H": { cores: "6 cœurs / 12 threads", boost: "4,5", cache: "12", igpu: "Intel UHD Graphics" },
  "Intel Core i7-11850H": { cores: "8 cœurs / 16 threads", boost: "4,8", cache: "24", igpu: "Intel UHD Graphics" },
  "Intel Core i7-1265U": { cores: "10 cœurs (2P + 8E) / 12 threads", boost: "4,8", cache: "12", igpu: "Intel Iris Xe Graphics" },
  "Intel Core i7-12650HX": { cores: "14 cœurs (6P + 8E) / 20 threads", boost: "4,7", cache: "24", igpu: "Intel UHD Graphics" },
  "Intel Core i5-1345U": { cores: "10 cœurs (2P + 8E) / 12 threads", boost: "4,7", cache: "12", igpu: "Intel Iris Xe Graphics" },
  "Intel Core i7-1370P": { cores: "14 cœurs (6P + 8E) / 20 threads", boost: "5,2", cache: "24", igpu: "Intel Iris Xe Graphics" },
  "Intel Core i5-14500HX": { cores: "14 cœurs (6P + 8E) / 20 threads", boost: "4,9", cache: "24", igpu: "Intel UHD Graphics" },
  "Intel Core Ultra 5 225U": { cores: "12 cœurs (2P + 8E + 2LP-E) / 14 threads", boost: "4,8", cache: "12", igpu: "Intel Graphics" },
  "Intel Core Ultra 5 235U": { cores: "12 cœurs (2P + 8E + 2LP-E) / 14 threads", boost: "4,9", cache: "12", igpu: "Intel Graphics" },
  "Intel Core Ultra 5 228V": { cores: "8 cœurs (4P + 4LP-E) / 8 threads", boost: "4,5", cache: "8", igpu: "Intel Arc 130V" },
  "Intel Core Ultra 5 238V": { cores: "8 cœurs (4P + 4LP-E) / 8 threads", boost: "4,7", cache: "8", igpu: "Intel Arc 130V" },
  "Intel Core Ultra 7 265H": { cores: "16 cœurs (6P + 8E + 2LP-E) / 16 threads", boost: "5,3", cache: "24", igpu: "Intel Arc 140T" },
  "AMD Ryzen 7 260": { cores: "8 cœurs / 16 threads", boost: "5,1", cache: "16", igpu: "AMD Radeon 780M" },
};

// La mémoire dédiée d'une carte graphique (nom exact de l'option « Carte graphique »).
const GPUS: Record<string, string> = {
  "NVIDIA GeForce GTX 1060": "6 Go GDDR5",
  "NVIDIA GeForce GTX 1650": "4 Go GDDR6",
  "NVIDIA GeForce RTX 2060 Max-Q": "6 Go GDDR6",
  "NVIDIA GeForce RTX 3050": "4 Go GDDR6",
  "NVIDIA GeForce RTX 3060": "6 Go GDDR6",
  "NVIDIA GeForce RTX 3070 Ti": "8 Go GDDR6",
  "NVIDIA GeForce RTX 3080": "8 Go GDDR6",
  "NVIDIA GeForce RTX 4050": "6 Go GDDR6",
  "NVIDIA GeForce RTX 4060": "8 Go GDDR6",
  "NVIDIA Quadro T1000": "4 Go GDDR5",
  "NVIDIA Quadro T2000": "4 Go GDDR5",
  "NVIDIA RTX A1000": "6 Go GDDR6",
};

// Ce qui dépend de la gamme (ports, clavier ; le Wi-Fi change d'une génération à l'autre, il est dans WIFI), reconnue par le début du nom du modèle (le premier qui correspond gagne : du plus précis au plus large).
type Family = { ports: string; keyboard?: string };
const FAMILIES: [string, Family][] = [
  ["EliteBook x360", { ports: "2 USB-C Thunderbolt 4, 1 USB-A, HDMI, prise casque/micro", keyboard: "Rétroéclairé" }],
  ["EliteBook 8", { ports: "2 USB-C Thunderbolt, 2 USB-A, HDMI, prise casque/micro", keyboard: "Rétroéclairé" }],
  ["EliteBook", { ports: "2 USB-C, 2 USB-A, HDMI, prise casque/micro", keyboard: "Rétroéclairé" }],
  ["Elite Dragonfly", { ports: "2 USB-C Thunderbolt 4, 1 USB-A, HDMI, prise casque/micro", keyboard: "Rétroéclairé" }],
  ["ProBook", { ports: "2 USB-C, 2 USB-A, HDMI, lecteur de cartes, prise casque/micro", keyboard: "Pavé numérique, rétroéclairé selon la version" }],
  ["250 G10", { ports: "2 USB-A, 1 USB-C, HDMI, lecteur de cartes, prise casque/micro", keyboard: "Pavé numérique" }],
  ["ZBook", { ports: "2 USB-C Thunderbolt 4, USB-A, HDMI, lecteur de cartes, prise casque/micro", keyboard: "Rétroéclairé" }],
  ["Victus", { ports: "USB-C, 2 USB-A, HDMI 2.1, RJ-45, prise casque/micro", keyboard: "Rétroéclairé, pavé numérique" }],
  ["OMEN", { ports: "USB-C Thunderbolt 4, USB-A, HDMI 2.1, RJ-45, prise casque/micro", keyboard: "Rétroéclairé, pavé numérique" }],
  ["Pavilion Gaming", { ports: "USB-C, 2 USB-A, HDMI, RJ-45, lecteur de cartes, prise casque/micro", keyboard: "Rétroéclairé, pavé numérique" }],
  ["Pavilion", { ports: "USB-C, 2 USB-A, HDMI, lecteur de cartes, prise casque/micro", keyboard: "Rétroéclairé" }],
  ["OmniBook", { ports: "2 USB-C Thunderbolt 4, USB-A, HDMI, prise casque/micro", keyboard: "Rétroéclairé" }],
  ["ThinkPad X1", { ports: "2 USB-C Thunderbolt 4, 2 USB-A, HDMI, prise casque/micro", keyboard: "Rétroéclairé, TrackPoint" }],
  ["ThinkPad T14", { ports: "2 USB-C (Thunderbolt 4), 2 USB-A, HDMI, RJ-45, prise casque/micro", keyboard: "Rétroéclairé, TrackPoint" }],
  ["ThinkPad P1", { ports: "2 USB-C Thunderbolt 4, 2 USB-A, HDMI, prise casque/micro", keyboard: "Rétroéclairé, pavé numérique, TrackPoint" }],
  ["ThinkPad P", { ports: "2 USB-C Thunderbolt 3, 2 USB-A, HDMI, RJ-45, lecteur de cartes, prise casque/micro", keyboard: "Rétroéclairé, pavé numérique, TrackPoint" }],
  ["ThinkPad", { ports: "2 USB-C, 2 USB-A, HDMI, prise casque/micro", keyboard: "Rétroéclairé, TrackPoint" }],
  ["ThinkBook", { ports: "USB-C, 2 USB-A, HDMI, RJ-45, lecteur de cartes, prise casque/micro", keyboard: "Pavé numérique" }],
  ["IdeaPad", { ports: "USB-C, USB-A, HDMI, prise casque/micro", keyboard: "Rétroéclairé selon la version" }],
  ["Yoga Slim", { ports: "2 USB-C Thunderbolt 4, USB-A, prise casque/micro", keyboard: "Rétroéclairé" }],
  ["LOQ", { ports: "USB-C, 3 USB-A, HDMI 2.1, RJ-45, prise casque/micro", keyboard: "Rétroéclairé, pavé numérique" }],
  ["Legion", { ports: "USB-C, 3 USB-A, HDMI 2.1, RJ-45, prise casque/micro", keyboard: "Rétroéclairé, pavé numérique" }],
  ["Vivobook", { ports: "USB-C, 2 USB-A, HDMI, prise casque/micro", keyboard: "Rétroéclairé selon la version" }],
  ["E510", { ports: "USB-C, 2 USB-A, HDMI, prise casque/micro", keyboard: "Pavé numérique" }],
  ["ZenBook", { ports: "2 USB-C Thunderbolt 4, USB-A, HDMI, prise casque/micro", keyboard: "Rétroéclairé" }],
  ["Zenbook", { ports: "2 USB-C Thunderbolt 4, USB-A, HDMI, prise casque/micro", keyboard: "Rétroéclairé" }],
  ["ExpertBook", { ports: "USB-C, 2 USB-A, HDMI, RJ-45, prise casque/micro", keyboard: "Rétroéclairé selon la version" }],
  ["ROG", { ports: "USB-C, 3 USB-A, HDMI 2.1, RJ-45, prise casque/micro", keyboard: "Rétroéclairé RGB, pavé numérique" }],
  ["TUF", { ports: "USB-C, 2 USB-A, HDMI 2.0, RJ-45, prise casque/micro", keyboard: "Rétroéclairé, pavé numérique" }],
  ["Aspire", { ports: "USB-C, 2 USB-A, HDMI, RJ-45, prise casque/micro", keyboard: "Pavé numérique" }],
  ["Nitro", { ports: "USB-C, 3 USB-A, HDMI 2.1, RJ-45, prise casque/micro", keyboard: "Rétroéclairé, pavé numérique" }],
  ["Swift", { ports: "2 USB-C Thunderbolt 4, USB-A, HDMI, prise casque/micro", keyboard: "Rétroéclairé" }],
  ["Surface Laptop", { ports: "USB-C, USB-A, prise casque, connecteur Surface Connect", keyboard: "Rétroéclairé" }],
  ["GF63", { ports: "USB-C, 3 USB-A, HDMI, prise casque/micro", keyboard: "Rétroéclairé, pavé numérique" }],
  ["Modern", { ports: "USB-C, 2 USB-A, HDMI, prise casque/micro", keyboard: "Rétroéclairé" }],
  ["Galaxy Book", { ports: "2 USB-C Thunderbolt 4, USB-A, HDMI, lecteur microSD, prise casque/micro", keyboard: "Rétroéclairé, pavé numérique" }],
  ["MagicBook", { ports: "USB-C, 2 USB-A, HDMI, prise casque/micro", keyboard: "Rétroéclairé" }],
  ["Tecra", { ports: "2 USB-C, 2 USB-A, HDMI, RJ-45, prise casque/micro", keyboard: "Rétroéclairé" }],
];

// Le Wi-Fi des modèles dont on est sûr (les autres : la ligne n'apparaît pas).
const WIFI: Record<string, string> = {
  "Surface Laptop 7": "Wi-Fi 7 + Bluetooth 5.4",
  "Surface Laptop for Business 7": "Wi-Fi 7 + Bluetooth 5.4",
  "Surface Pro 11 for Business": "Wi-Fi 7 + Bluetooth 5.4",
  "Surface Pro 12 pouces": "Wi-Fi 7 + Bluetooth 5.4",
};

// « 4,6 GHz » : la fréquence a une virgule en français ; le cache s'écrit en Mo.
const detail = (cpu: Cpu) => `${cpu.cores}, jusqu'à ${cpu.boost} GHz, ${cpu.cache} Mo de cache`;

// Ce que la fiche dit du processeur des appareils en vente. Plusieurs processeurs : seulement ce qu'ils ont en commun.
export function processorFacts(names: string[]): { detail: string; igpu: string } | null {
  const cpus = names.map((name) => CPUS[name]);
  const [first] = cpus;
  if (!first || cpus.some((cpu) => !cpu || cpu.cores !== first.cores || cpu.cache !== first.cache || cpu.igpu !== first.igpu)) return null;
  const same = cpus.every((cpu) => cpu.boost === first.boost);
  return { detail: same ? detail(first) : `${first.cores}, ${first.cache} Mo de cache`, igpu: first.igpu };
}

// Les caractéristiques de plus d'un PC, à ajouter à celles de laptop() (Écran, Système, Usage). `cfg` = « Processeur|RAM|Stockage|Carte graphique ».
export function laptopSheet(name: string, cfg: string): Record<string, string> {
  const [cpuName, , , gpuName] = cfg.split("|");
  const sheet: Record<string, string> = {};
  const cpu = CPUS[cpuName];
  if (cpu) {
    sheet["Détail du processeur"] = detail(cpu);
    sheet["Graphique intégré"] = cpu.igpu;
    if (cpu.memory) {
      sheet["Type de mémoire"] = cpu.memory;
    }
  }
  if (gpuName && GPUS[gpuName]) {
    sheet["Mémoire graphique"] = GPUS[gpuName];
  }
  const family = FAMILIES.find(([prefix]) => name.startsWith(prefix))?.[1];
  if (family) {
    sheet.Ports = family.ports;
    if (family.keyboard) {
      sheet["Type de clavier"] = family.keyboard;
    }
  }
  if (WIFI[name]) {
    sheet["Connectivité sans fil"] = WIFI[name];
  }
  return sheet;
}

// Pour le test : les processeurs et les cartes graphiques des PC qui n'ont aucune ligne dans les tables.
export const SHEET_TABLES = { CPUS, GPUS, FAMILIES };
