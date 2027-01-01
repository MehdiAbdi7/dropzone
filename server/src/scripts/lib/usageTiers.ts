// La gamme PROPOSÉE d'une configuration de PC dans chacun de ses usages (27/12, demande de Mehdi), d'après sa carte graphique,
// son processeur et sa RAM, comme le décrivent les textes de la liste « Usage ». C'est une proposition : le magasin la relit
// avant qu'elle soit écrite, et la change ensuite sur chaque variante. Sans base de données.

export type Tier = "entrée de gamme" | "milieu de gamme" | "haut de gamme";
const TIERS: Tier[] = ["entrée de gamme", "milieu de gamme", "haut de gamme"];
const tier = (level: 1 | 2 | 3): Tier => TIERS[level - 1];

export type Config = { cpu: string | null; ram: string | null; gpu: string | null; weight: string | null };

// 1 : modeste (i3, Celeron), 2 : courant (i5, Ryzen 5), 3 : puissant (i7, Ryzen 7, Apple Pro et Max). `null` : inconnu.
export function cpuLevel(cpu: string | null): 1 | 2 | 3 | null {
  if (!cpu) return null;
  if (/apple m\d/i.test(cpu)) return /\b(pro|max|ultra)\b/i.test(cpu) ? 3 : 2;
  if (/celeron|pentium|athlon|atom/i.test(cpu)) return 1;
  if (/xeon|snapdragon x\d? elite/i.test(cpu)) return 3;
  if (/snapdragon x/i.test(cpu)) return 2;
  const found = cpu.match(/\b(?:i|ryzen (?:ai )?|core ultra |core )([3579])\b/i)?.[1] ?? cpu.match(/\bi([3579])-/i)?.[1];
  if (!found) return null;
  const level = found === "3" ? 1 : found === "5" ? 2 : 3;
  // Un processeur Intel de 8e génération ou plus ancien (« i7-8665U ») vaut un cran de moins qu'un récent.
  const old = /\bi[3579]-[2-8]\d{3}[a-z]?\b/i.test(cpu);
  return (old ? Math.max(1, level - 1) : level) as 1 | 2 | 3;
}

export const ramSize = (ram: string | null): number | null => Number(ram?.match(/(\d+) ?(?:go|gb)/i)?.[1]) || null;

// La force de la carte : 0 intégrée au processeur, 1 petite dédiée, 2 RTX de milieu, 3 grosse RTX.
export function gpuLevel(gpu: string | null): 0 | 1 | 2 | 3 {
  if (!gpu) return 0;
  if (/rtx ?(3070 ?ti|3080|4070|4080|4090|5070|5080|5090)/i.test(gpu)) return 3;
  if (/rtx ?(2060|2070|2080|3050|3060|3070|4050|4060|5050|5060)/i.test(gpu)) return 2;
  if (/\brx ?(6800|6850|7900)/i.test(gpu)) return 3;
  if (/\brx ?(5600|5700|6600|6650|6700|7600|7700)/i.test(gpu)) return 2;
  return /gtx|rtx|\brx ?\d{3,4}|quadro|\bt\d{3,4}\b|\bmx\d{3}/i.test(gpu) ? 1 : 0;
}

const weightKg = (weight: string | null): number | null => Number(weight?.match(/[\d,.]+/)?.[0].replace(",", ".")) || null;

// `null` : il manque une information pour juger.
export function proposeTier(usage: string, { cpu, ram, gpu, weight }: Config): Tier | null {
  const card = gpuLevel(gpu);
  // Le jeu ne dépend que de la carte : RTX 4070 et plus en haut, RTX 3050 à 4060 au milieu, le reste en entrée.
  if (usage === "Gaming") return tier(card === 3 ? 3 : card === 2 ? 2 : 1);
  if (usage === "Léger et autonome") {
    const kilos = weightKg(weight);
    return kilos === null ? null : tier(kilos <= 1.3 ? 3 : kilos <= 1.5 ? 2 : 1);
  }
  const chip = cpuLevel(cpu);
  const memory = ramSize(ram);
  if (chip === null || memory === null) return null;
  // Une puce Apple Pro ou Max a une partie graphique forte, sans carte séparée.
  const appleStrong = /apple m\d.*\b(pro|max|ultra)\b/i.test(cpu ?? "");
  const enough = chip >= 2 && memory >= 16;
  switch (usage) {
    case "Montage vidéo et photo":
      return tier(chip === 3 && memory >= 16 && (card >= 2 || appleStrong) ? 3 : enough ? 2 : 1);
    case "Graphisme et design":
      return tier((chip === 3 && memory >= 32) || (memory >= 16 && (card >= 2 || appleStrong)) ? 3 : enough ? 2 : 1);
    case "3D et architecture":
      return tier(card >= 2 && chip === 3 && memory >= 32 ? 3 : (card >= 1 || appleStrong) && memory >= 16 ? 2 : 1);
    case "Développement":
      return tier(chip === 3 && memory >= 32 ? 3 : enough ? 2 : 1);
    default:
      // Web, bureautique, tactile et les usages ajoutés à la main.
      return tier(chip === 3 && memory >= 16 ? 3 : enough ? 2 : 1);
  }
}

// Tous les usages qu'une configuration permet vraiment (01/01, règle de Mehdi : plusieurs par PC, et rester logique).
export function proposeUsages(config: Config, sheet: { name: string; screen: string | null }): string[] {
  const card = gpuLevel(config.gpu);
  const chip = cpuLevel(config.cpu) ?? 0;
  const memory = ramSize(config.ram) ?? 0;
  const appleStrong = /apple m\d.*\b(pro|max|ultra)\b/i.test(config.cpu ?? "");
  const creates = chip >= 2 && memory >= 16;
  const kilos = weightKg(config.weight);
  const usages: [usage: string, fits: boolean][] = [
    ["Web et famille", true],
    ["Études et bureautique", true],
    // Une carte de calcul (Quadro, T500) n'est pas une carte de jeu.
    ["Gaming", card >= 2 || /gtx|geforce rtx|rtx ?\d{4}/i.test(config.gpu ?? "")],
    ["Montage vidéo et photo", creates],
    ["Graphisme et design", creates],
    ["Développement", creates],
    ["3D et architecture", creates && (card >= 1 || appleStrong)],
    ["Léger et autonome", kilos !== null && kilos <= 1.5],
    ["Tactile et 2-en-1", /tactile|2-en-1/i.test(`${sheet.name} ${sheet.screen ?? ""}`) && !/non tactile/i.test(sheet.screen ?? "")],
  ];
  return usages.filter(([, fits]) => fits).map(([usage]) => usage);
}
