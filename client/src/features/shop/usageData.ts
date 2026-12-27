// Ce qu'un PC donne dans chacun de ses usages (27/12, demande de Mehdi).
//
// LES JEUX : des MOYENNES MESURÉES par Notebookcheck sur des PC portables (gpuBench.ts). Rien n'est estimé : un jeu qui n'a
// pas été mesuré avec une carte n'a pas de chiffre. Warzone n'y est pas, Call of Duty Black Ops 6 le remplace.
//
// LES AUTRES USAGES (plus bas) : des ordres de grandeur par gamme, écrits à la main.
import { GPU_CARDS, type GpuCard } from "./gpuBench";
import { usageSlug } from "./usage";

export const RESOLUTIONS = [
  { id: "fhd", label: "Full HD", size: "1920 × 1080", settings: "réglages élevés" },
  { id: "qhd", label: "2K (QHD)", size: "2560 × 1440", settings: "réglages ultra" },
  { id: "uhd", label: "4K", size: "3840 × 2160", settings: "réglages ultra" },
] as const;
export type Resolution = (typeof RESOLUTIONS)[number]["id"];

const GAMES: Record<string, string> = {
  val: "Valorant",
  cs2: "Counter-Strike 2",
  fn: "Fortnite",
  gta: "GTA V",
  fh5: "Forza Horizon 5",
  cod: "Call of Duty BO6",
  cp: "Cyberpunk 2077",
};
// Les jeux récents et gourmands : ce sont eux qui disent si une carte est faite pour une résolution. Valorant à 200 images par
// seconde ne prouve pas qu'on jouera à Cyberpunk.
const HEAVY = ["cp", "cod", "fh5"];

// Le nom d'une carte sans sa marque ni sa mémoire : « NVIDIA GeForce RTX 4060 8 Go » → « rtx 4060 ».
const bare = (name: string) =>
  name.toLowerCase().replace(/nvidia|geforce|quadro|amd|intel|laptop|mobile|\bgpu\b|graphics(?!\s*$)/g, " ").replace(/\b\d+ ?(go|gb)\b/g, " ").replace(/\s+/g, " ").trim();
const BY_NAME = new Map(GPU_CARDS.map((card) => [bare(card.name), card]));

export type Gpu = { card: GpuCard; vram: number };

// La carte écrite sur le PC → sa ligne du tableau. La 3050 existe en 4 et 6 Go, qui n'ont pas la même force : sans précision,
// la moins forte.
export function findGpu(written: string | null | undefined): Gpu | null {
  if (!written) return null;
  const memory = Number(written.match(/\b(\d+) ?(?:go|gb)\b/i)?.[1] ?? 0);
  const name = bare(written);
  const card = BY_NAME.get(memory ? `${name} ${memory}gb` : name) ?? BY_NAME.get(name) ?? BY_NAME.get(`${name} 4gb`);
  // La mémoire écrite sur le PC passe avant celle du tableau (une 3080 existe en 8 et en 16 Go).
  return card ? { card, vram: memory || card.vram } : null;
}

// EA SPORTS FC 27 : aucune mesure publiée par carte, on juge d'après la configuration OFFICIELLE d'EA (60 images par seconde),
// https://help.ea.com/en/articles/ea-sports-fc/system-requirements/ (lue le 27/12/2026). EA nomme des cartes de PC fixe : sur
// portable il faut la catégorie au-dessus (la 4060 portable pour leur RTX 3060, la 4080 portable pour leur RTX 4070).
const FC27: { atLeast: string; says: string }[] = [
  { atLeast: "rtx 4080", says: "4K, réglages ultra" },
  { atLeast: "rtx 4060", says: "2K (1440p), réglages élevés" },
  { atLeast: "gtx 1660 ti", says: "Full HD, réglages moyens" },
  { atLeast: "gtx 1050 ti", says: "720p, réglages bas" },
];

// `null` : la carte n'est pas classée, on ne dit rien. `says` null : elle est sous le minimum d'EA.
export function fc27({ card }: Gpu): { says: string | null } | null {
  if (!card.rank) return null;
  return { says: FC27.find(({ atLeast }) => card.rank <= (BY_NAME.get(atLeast)?.rank ?? 0))?.says ?? null };
}

// « good » : à partir de 55 images par seconde dans les jeux gourmands ; « fair » : jouable à partir de 30 ; « low » : en Full HD
// seulement en baissant les réglages ; « bad » : pas faite pour ; « unknown » : rien n'a été mesuré.
export type Verdict = "good" | "fair" | "low" | "bad" | "unknown";
export const VERDICTS: Record<Verdict, string> = { good: "Faite pour", fair: "Possible", low: "En réglages bas", bad: "Pas faite pour", unknown: "Pas de mesure" };

export type GameLine = { game: string; fps: number; low: number };
export type CardFps = Record<Resolution, { verdict: Verdict; lines: GameLine[] }>;

const median = (values: number[]): number | null => {
  if (values.length === 0) return null;
  const sorted = values.toSorted((a, b) => a - b);
  return (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.floor(sorted.length / 2)]) / 2;
};

// La carte du PC → ses images par seconde par jeu et par résolution. Carte sans mesure : null, plutôt qu'un chiffre au hasard.
export function gameLines(gpu: string | null | undefined): CardFps | null {
  const data = findGpu(gpu)?.card.data;
  if (!data) return null;
  const measured = new Map(data.split(" ").map((one) => { const [id, values] = one.split(":"); return [id, values.split("/").map(Number)]; }));
  const at = (column: number) =>
    Object.keys(GAMES).flatMap((id) => {
      const values = measured.get(id);
      if (!values?.[column]) return [];
      return [{ id, game: GAMES[id], fps: values[column], low: column === 1 ? values[0] : 0 }];
    });
  const score = (column: number) => {
    const lines = at(column);
    const heavy = lines.filter((line) => HEAVY.includes(line.id));
    return median((heavy.length > 0 ? heavy : lines).map((line) => line.fps));
  };
  const rate = (value: number): Verdict => (value >= 55 ? "good" : value >= 30 ? "fair" : "bad");
  const full = score(1);
  const lowered = score(0);
  const fhd: Verdict = full !== null && full >= 30 ? rate(full) : lowered !== null && lowered >= 30 ? "low" : full === null ? "unknown" : "bad";
  // Une carte qui peine en Full HD n'est pas faite pour plus grand, mesuré ou non.
  const bigger = (column: number): Verdict => {
    const value = score(column);
    return value !== null ? rate(value) : fhd === "good" ? "unknown" : "bad";
  };
  const lines = (column: number): GameLine[] => at(column).map(({ game, fps, low }) => ({ game, fps, low }));
  return { fhd: { verdict: fhd, lines: lines(1) }, qhd: { verdict: bigger(2), lines: lines(2) }, uhd: { verdict: bigger(3), lines: lines(3) } };
}

export const LEVELS = ["Non conseillé", "Possible", "Correct", "Très fluide"] as const;

// Par usage, les tâches qui comptent et leur niveau en entrée, milieu et haut de gamme (0 à 3, voir LEVELS).
const TASKS: Record<string, [string, number, number, number][]> = {
  "web-et-famille": [["Navigation et vidéos", 3, 3, 3], ["Visioconférence", 2, 3, 3], ["Beaucoup d’onglets", 1, 2, 3], ["Petite retouche photo", 0, 2, 3]],
  "etudes-et-bureautique": [["Word et PowerPoint", 3, 3, 3], ["Logiciels de gestion", 2, 3, 3], ["Gros fichiers Excel", 1, 2, 3], ["Power BI", 0, 1, 3]],
  gaming: [["Jeux légers", 2, 3, 3], ["Jeux récents", 1, 2, 3], ["Réglages au maximum", 0, 1, 3]],
  "montage-video-et-photo": [["Retouche photo", 2, 3, 3], ["Vidéo 1080p", 1, 3, 3], ["Vidéo 4K", 0, 1, 3], ["Effets et exports", 0, 2, 3]],
  "graphisme-et-design": [["Canva", 3, 3, 3], ["Photoshop et Illustrator", 1, 3, 3], ["Très gros fichiers", 0, 2, 3], ["After Effects", 0, 1, 3]],
  developpement: [["Web et Python", 3, 3, 3], ["Docker et bases de données", 1, 3, 3], ["Émulateur Android", 0, 2, 3], ["Machines virtuelles", 0, 1, 3]],
  "3d-et-architecture": [["AutoCAD 2D", 3, 3, 3], ["SketchUp et Revit", 1, 2, 3], ["SolidWorks", 1, 2, 3], ["Rendus Blender", 0, 1, 3]],
  "leger-et-autonome": [["Facile à transporter", 1, 2, 3], ["Autonomie", 1, 2, 3], ["Puissance", 1, 2, 3]],
  "tactile-et-2-en-1": [["Prise de notes", 3, 3, 3], ["Présentations", 3, 3, 3], ["Dessin au stylet", 1, 2, 3]],
};

export function taskLines(label: string, tier: string | null): { task: string; level: number }[] {
  const column = ["entree", "milieu", "haut"].indexOf(tier ?? "");
  if (column < 0) return [];
  return (TASKS[usageSlug(label)] ?? []).map(([task, ...levels]) => ({ task, level: levels[column] }));
}
