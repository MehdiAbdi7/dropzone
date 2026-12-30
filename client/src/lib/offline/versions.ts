// « Télécharger le back-office » sans tout revérifier (13/12, par partie depuis le 30/12). Le serveur donne, pour chaque zone
// de données, un numéro qui change à chaque écriture dans la base (GET /admin/offline/versions). Chaque partie téléchargée
// garde le numéro de son dernier téléchargement complet : différent de celui du serveur, elle a du nouveau.

export const AREAS = ["catalog", "orders", "repairs", "data"] as const;
export type Area = (typeof AREAS)[number];
// `changes` : ce qui a changé dans le catalogue depuis le numéro envoyé (targeted.ts). Jamais gardé sur le téléphone.
export type Versions = Record<Area, number> & { changes?: unknown };

// Les parties de la fenêtre, dans l'ordre où elles se téléchargent : les photos en dernier, les autres disent lesquelles.
export const PARTS = ["pages", "catalog", "orders", "repairs", "data", "photos"] as const;
export type Part = (typeof PARTS)[number];

// Ce qu'on note d'une partie téléchargée en entier. `mark` : son numéro (voir `markOf`). `build` : la version du site.
// `fullAt` : la dernière fois que le catalogue a été revérifié page par page.
export type PartRecord = { at: number; mark: string; bytes: number; build: string; fullAt: number };
export type PartRecords = Partial<Record<Part, PartRecord>>;

const PARTS_KEY = "dropzone-offline-parts";

// La zone d'une lecture des « autres écrans » (download.ts) : le catalogue et ses fiches, les pièces de l'atelier, ou le
// reste (tableau de bord, clients, dépenses, historique, réglages, comptes…).
export function areaOf(url: string): Area {
  const path = url.split("?")[0];
  if (/^\/admin\/(products|catalog|models)(\/|$)/.test(path) || ["/admin/brands", "/admin/accessory-makers", "/admin/choices", "/admin/gift-options"].includes(path)) return "catalog";
  if (/^\/admin\/parts?(\/|-|$)/.test(path)) return "repairs";
  return "data";
}

// Le numéro d'une partie aujourd'hui. Les pages ne changent qu'avec le site. Les commandes et les chiffres suivent aussi le
// jour : « aujourd'hui » n'est plus la même période le lendemain, même sans vente. `null` : le serveur n'a pas répondu.
export function markOf(part: Exclude<Part, "photos">, fresh: Versions | null, today: string, build: string): string | null {
  if (part === "pages") return build;
  if (!fresh) return null;
  return part === "orders" || part === "data" ? `${fresh[part]} ${today}` : String(fresh[part]);
}

export function parseVersions(value: unknown): Versions | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  return AREAS.every((area) => Number.isInteger(record[area])) ? (record as Versions) : null;
}

export function partRecords(): PartRecords {
  try {
    return (JSON.parse(localStorage.getItem(PARTS_KEY) ?? "null") as PartRecords | null) ?? {};
  } catch {
    return {};
  }
}
export const notePart = (part: Part, record: PartRecord) => localStorage.setItem(PARTS_KEY, JSON.stringify({ ...partRecords(), [part]: record }));
// Les photos que Cloudinary n'a plus (appareil vendu, photo remplacée) mais qu'une ancienne page gardée cite encore : les
// redemander échouerait toujours. L'adresse d'une photo change avec elle, celle-ci ne reviendra pas.
const GONE_KEY = "dropzone-photos-gone";
export function gonePhotos(): string[] {
  try {
    return (JSON.parse(localStorage.getItem(GONE_KEY) ?? "null") as string[] | null) ?? [];
  } catch {
    return [];
  }
}
export const noteGone = (urls: string[]) => localStorage.setItem(GONE_KEY, JSON.stringify([...new Set([...gonePhotos(), ...urls])]));

export const forgetParts = () => [PARTS_KEY, GONE_KEY].forEach((key) => localStorage.removeItem(key));

// Les numéros du serveur, ou null s'il ne répond pas : tout est alors redemandé.
export async function readVersions(fetcher: typeof fetch = fetch, since?: number): Promise<Versions | null> {
  try {
    const response = await fetcher(`/api/admin/offline/versions${since ? `?since=${since}` : ""}`, { credentials: "include" });
    if (!response.ok) return null;
    return parseVersions(((await response.json()) as { data: unknown }).data);
  } catch {
    return null;
  }
}
