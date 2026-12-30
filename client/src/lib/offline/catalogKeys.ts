import type { FetchArgs } from "@reduxjs/toolkit/query";

// Le catalogue gardé pour le hors ligne (09/12), partie sans navigateur : quelles lectures on garde, sous quelle clé, et
// comment on retrouve un appareil dans ce qui a été gardé quand le serveur ne répond pas.

// Les lectures gardées. Le sélecteur de produits : le parcours (catégories, séries, affiches, couleurs) et la recherche
// d'appareils. Les pièces de l'atelier (10/12) : leur liste, leurs catégories et les appareils où elles vont. Et les
// réparations en cours (10/12, listes, compteurs, fiches) : elles montrent des clients, d'où l'oubli à la déconnexion.
// La recherche est comparée à l'identique (jamais « /admin/variants/12/arrivals », qui montre des achats).
export const DELIVERY_PATHS = ["/admin/deliveries/summary"];
export const PART_PATHS = ["/admin/parts", "/admin/part-categories", "/admin/part-devices"];
// Les autres écrans du back-office (10/12, « Télécharger le back-office ») : tableau de bord, clients, dépenses,
// historique, produits, catalogue, comptes et réglages. Consultation seulement sans réseau ; le code des prix d'achat
// (`/admin/cost-pin`) et le compte connecté (`/auth/me`) n'y sont pas.
const SCREEN_PATHS = [
  "/admin/stats",
  "/admin/stats/overview",
  "/admin/trade-ins",
  "/admin/customers",
  "/admin/history",
  "/admin/statistics",
  "/admin/statistics/sales",
  "/admin/sales/today",
  "/admin/products",
  "/admin/brands",
  "/admin/accessory-makers",
  "/admin/models",
  "/admin/models/screen-sizes",
  "/admin/catalog",
  "/admin/catalog/sheet",
  "/admin/choices",
  "/admin/gift-options",
  "/admin/accounts",
  "/admin/store/reservation",
  "/stage",
  "/store/hours",
  "/store/reservation",
  "/store/online-orders",
];
// Les mêmes, avec un numéro : une fiche produit, les pages du catalogue, les couleurs d'un modèle, les photos et le reçu d'une
// commande, le journal d'une pièce.
const SCREEN_ITEMS = /^\/admin\/(products\/\d+|customers\/-?\d+\/orders|orders\/\d+\/(photos|receipt)|parts\/\d+\/movements|catalog\/(categories|brands|series)\/\d+|models\/\d+\/colors)$/;
const KEPT_PATHS = ["/admin/variants", "/categories", "/series", "/colors", "/admin/cash/today", "/admin/invoice-settings", ...DELIVERY_PATHS, ...PART_PATHS, ...SCREEN_PATHS];

export function catalogKey(args: string | FetchArgs): string | null {
  const url = typeof args === "string" ? args : args.url;
  if (typeof args !== "string" && (args.method ?? "GET").toUpperCase() !== "GET") return null;
  const [path, inline] = url.split("?");
  const wanted = KEPT_PATHS.includes(path) || /^\/admin\/orders(\/-?[0-9]+)?$/.test(path) || /^\/admin\/repairs(\/counts|\/-?\d+)?$/.test(path) || path.startsWith("/series/") || path.startsWith("/accessories/") || SCREEN_ITEMS.test(path);
  if (!wanted) return null;
  const search = new URLSearchParams(inline ?? "");
  if (typeof args !== "string") {
    for (const [name, value] of Object.entries(args.params ?? {})) {
      if (value !== undefined && value !== "") search.set(name, String(value));
    }
  }
  // Les paramètres dans l'ordre alphabétique : la même recherche donne toujours la même clé.
  search.sort();
  const text = search.toString();
  return text ? `${path}?${text}` : path;
}

// Une lecture du catalogue qui ne répond pas en 10 secondes est traitée comme un réseau coupé : on passe au catalogue gardé.
// Sans ce délai, une 5G « connectée » où rien ne passe laisserait l'écran sur « Chargement… » sans fin.
export const CATALOG_TIMEOUT_MS = 10_000;

export function withCatalogTimeout(args: string | FetchArgs, timeout: number = CATALOG_TIMEOUT_MS): FetchArgs {
  return typeof args === "string" ? { url: args, timeout } : { ...args, timeout };
}

// La « génération » du catalogue gardé : elle avance à chaque oubli (déconnexion, autre compte, session expirée). Une écriture
// décidée AVANT l'oubli et qui arrive APRÈS (une lecture lente, la tournée de préparation) retrouve une autre génération et
// n'écrit pas : le catalogue de l'ancien compte ne revient pas dans le cache.
export function createGeneration() {
  let current = 0;
  return { now: () => current, bump: () => void current++, same: (seen: number) => seen === current };
}

export const isVariantsKey = (key: string) => key === "/admin/variants" || key.startsWith("/admin/variants?");

// Ce qu'on lit d'un appareil gardé : de quoi le retrouver par mots, comme le fait le serveur (sans accents ni majuscules).
export type KeptHit = { reference: string; productName: string; options: unknown; condition: string };
type KeptBody = { data: KeptHit[]; meta: { total: number } };

const normalize = (text: string) => text.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");

const textOf = (hit: KeptHit) => {
  const values = hit.options && typeof hit.options === "object" ? Object.values(hit.options as Record<string, unknown>).map(String) : [];
  return normalize([hit.productName, hit.reference, ...values].join(" "));
};

// La recherche hors ligne : on prend tous les appareils des recherches gardées de la même catégorie, on enlève les doublons
// (même référence), et on garde ceux où chaque mot tapé se retrouve. Moins fine que celle du serveur (pas de lettre doublée), mais
// suffisante pour retrouver un appareil au comptoir. `kept` : les réponses gardées avec leur clé.
export function searchKept(
  kept: { key: string; body: KeptBody }[],
  query: { q: string; category?: string; type?: string; condition?: string; limit: number },
): KeptBody {
  const words = normalize(query.q).split(/[\s\-–/]+/).filter(Boolean);
  const seen = new Map<string, KeptHit>();
  for (const { key, body } of kept) {
    if (!isVariantsKey(key)) continue;
    const params = new URLSearchParams(key.split("?")[1] ?? "");
    if (query.category && params.get("category") !== query.category) continue;
    // Les appareils gardés ne disent pas leur type : on ne prend que les recherches faites pour ce type.
    if (query.type && params.get("type") !== query.type) continue;
    for (const hit of body.data) seen.set(hit.reference, hit);
  }
  const found = [...seen.values()]
    .filter((hit) => !query.condition || hit.condition === query.condition)
    .filter((hit) => {
      const text = textOf(hit);
      return words.every((word) => text.includes(word));
    })
    .sort((a, b) => a.productName.localeCompare(b.productName) || a.reference.localeCompare(b.reference));
  return { data: found.slice(0, query.limit), meta: { total: found.length } };
}

// Une recherche de comptoir : sans accents, majuscules ni espaces (un téléphone s'écrit de plusieurs façons).
export function matchesText(q: string, fields: (string | null | undefined)[]): boolean {
  const squash = (value: string) => normalize(value).replace(/\s+/g, "");
  const wanted = squash(q);
  return fields.some((value) => squash(value ?? "").includes(wanted));
}

type KeptRepair = { reference: string; fullName: string; deviceName: string; phone: string };

// La recherche d'une réparation sans réseau, dans la liste gardée de l'onglet.
export function searchRepairs<Row extends KeptRepair>(list: { data: Row[] }, q: string): { data: Row[] } {
  return { data: list.data.filter((row) => matchesText(q, [row.reference, row.fullName, row.deviceName, row.phone])) };
}

// Les paramètres d'une clé de recherche d'appareils, pour la refaire hors ligne.
export function variantQuery(key: string): { q: string; category?: string; type?: string; condition?: string; limit: number } {
  const params = new URLSearchParams(key.split("?")[1] ?? "");
  return {
    q: params.get("q") ?? "",
    category: params.get("category") ?? undefined,
    type: params.get("type") ?? undefined,
    condition: params.get("condition") ?? undefined,
    limit: Number(params.get("limit")) || 50,
  };
}
