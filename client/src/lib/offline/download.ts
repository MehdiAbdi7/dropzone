import { canAccess, canEdit } from "@/features/admin/access";
import { periodRange, shiftPeriod } from "@/lib/period";
import type { Role } from "@/types/api";

// « Télécharger le back-office » (10/12), partie sans navigateur : quels écrans et quelles données garder pour un rôle.
// Les adresses doivent être celles que les écrans demandent à leur ouverture : c'est sous elles qu'ils les reliront.

// Les écrans à adresse fixe. Les fiches (produit, catalogue) s'ajoutent d'après les données, voir `followUps`.
const SCREENS = [
  "/admin",
  "/admin/vente",
  "/admin/echange",
  "/admin/livraisons",
  "/admin/commandes",
  "/admin/reparations",
  "/admin/pieces",
  "/admin/caisse",
  "/admin/magasin",
  "/admin/statistiques",
  "/admin/clients",
  "/admin/catalogue",
  "/admin/catalogue/modeles",
  "/admin/produits",
  "/admin/vitrine",
  "/admin/notifications",
  "/admin/reprises",
  "/admin/accueil",
  "/admin/listes",
  "/admin/comptes",
  "/admin/compte",
  "/admin/reglages",
];

export const screensFor = (role: Role): string[] => SCREENS.filter((screen) => canAccess(role, screen));

// Les commandes, les réparations, la caisse du jour et le sélecteur de produits ont leur propre tournée (catalog.ts) :
// ici, seulement ce que les autres écrans demandent. `today` : « AAAA-MM-JJ », l'heure d'Alger.
export function readsFor(role: Role, today: string): string[] {
  const reads: string[] = [];
  const when = (allowed: boolean, ...urls: string[]) => {
    if (allowed) reads.push(...urls);
  };
  const month = periodRange("month", today);
  const before = periodRange("month", shiftPeriod("month", today, -1));
  const history = (range: { from: string; to: string }) => `/admin/history?from=${range.from}&to=${range.to}`;

  // La barre du haut.
  reads.push("/store/online-orders");
  // Le tableau de bord, un par rôle.
  when(role === "admin", "/admin/stats", "/admin/stats/overview?days=7", "/admin/stats/overview?days=30");
  when(role === "technician", "/admin/parts");
  when(role === "store_manager", "/admin/sales/today");
  // La vente (formulaire de commande).
  when(canEdit(role, "/admin/vente"), "/store/hours", "/store/reservation");
  when(canAccess(role, "/admin/clients"), "/admin/customers?page=1");
  // Le mois en cours et le précédent : la page compare les deux.
  when(canAccess(role, "/admin/statistiques"), `${history(month)}&full=true`, history(before), `/admin/statistics?from=${month.from}&to=${month.to}`);
  // L'export des ventes (Excel, A4) lit les articles vendus de la période.
  when(canAccess(role, "/admin/statistiques"), ...[month, before].map((range) => `/admin/statistics/sales?from=${range.from}&to=${range.to}`));
  when(canAccess(role, "/admin/catalogue"), "/admin/catalog", "/admin/catalog/sheet");
  when(
    canAccess(role, "/admin/produits"),
    // La page Stock s'ouvre avec « Dispo » allumé (26/12) ; la liste entière reste pour « Dispo » éteint et les fiches épuisées.
    "/admin/products?page=1&sort=recent&stock=in",
    "/admin/products?page=1&sort=recent",
    "/admin/brands",
    "/admin/accessory-makers",
    "/admin/models",
    "/admin/models/screen-sizes",
    "/admin/choices",
    "/admin/gift-options",
  );
  // Les reprises et leurs couleurs : le technicien les voit sans avoir le catalogue (warmCatalog les prend pour les autres).
  when(canAccess(role, "/admin/reprises"), "/admin/trade-ins?status=pending", "/colors");
  when(role === "admin", "/stage", "/admin/accounts", "/admin/store/reservation");
  return reads;
}

type Followed = { reads: string[]; screens: string[]; photos: string[] };
type Ids = { id: number }[];
type Listed = { data: { id: number; image?: string | null }[]; pagination: { page: number; pages: number } };

// L'adresse de la page suivante d'une liste, ou rien à la dernière.
function nextPage(url: string, { page, pages }: Listed["pagination"]): string[] {
  const [path, query] = url.split("?");
  const params = new URLSearchParams(query);
  params.set("page", String(page + 1));
  params.sort();
  return page < pages ? [`${path}?${params}`] : [];
}

// Ce qu'une réponse fait découvrir : la page suivante, les fiches, les niveaux du catalogue et leurs photos.
export function followUps(url: string, body: unknown): Followed {
  const found: Followed = { reads: [], screens: [], photos: [] };
  const path = url.split("?")[0];
  const level = (ids: Ids, read: (id: number) => string, screen: (id: number) => string) => {
    for (const { id } of ids) {
      found.reads.push(read(id));
      found.screens.push(screen(id));
    }
  };

  if (path === "/admin/products") {
    const list = body as Listed;
    found.reads.push(...nextPage(url, list.pagination));
    level(list.data, (id) => `/admin/products/${id}`, (id) => `/admin/produits/${id}`);
    for (const { image } of list.data) if (image) found.photos.push(image);
  } else if (/^\/admin\/products\/\d+$/.test(path)) {
    // La fiche : les couleurs et les photos de son modèle (« Couleurs et photos » restait sur « Chargement… »).
    const model = (body as { data: { deviceModel: { id: number } | null } }).data.deviceModel;
    if (model) found.reads.push(`/admin/models/${model.id}/colors`);
  } else if (path === "/admin/trade-ins") {
    // Chaque reprise en attente propose les couleurs de son modèle.
    for (const { deviceModel } of (body as { data: { deviceModel: { id: number } | null }[] }).data) {
      if (deviceModel) found.reads.push(`/admin/models/${deviceModel.id}/colors`);
    }
  } else if (path === "/admin/customers") {
    const list = body as Listed;
    found.reads.push(...nextPage(url, list.pagination));
    // La fenêtre d'un client : ses commandes, et celles sans compte avec son numéro.
    found.reads.push(...list.data.map(({ id }) => `/admin/customers/${id}/orders`));
  } else if (path === "/admin/catalog") {
    level((body as { data: Ids }).data, (id) => `/admin/catalog/categories/${id}`, (id) => `/admin/catalogue/${id}`);
  } else if (/^\/admin\/catalog\/categories\/\d+$/.test(path)) {
    const { category, brands } = (body as { data: { category: { kind: string }; brands: Ids } }).data;
    // Accessoires : une « marque » est un type, sa page montre ses produits.
    if (category.kind === "accessory") level(brands, (id) => `/admin/products?brand=${id}&limit=50&page=1`, (id) => `/admin/catalogue/types/${id}`);
    else level(brands, (id) => `/admin/catalog/brands/${id}`, (id) => `/admin/catalogue/marques/${id}`);
  } else if (/^\/admin\/catalog\/brands\/\d+$/.test(path)) {
    level((body as { data: { series: Ids } }).data.series, (id) => `/admin/catalog/series/${id}`, (id) => `/admin/catalogue/series/${id}`);
  }
  return found;
}

// Lit tout l'ensemble, `parallel` à la fois, y compris ce que les lectures y ajoutent. Par vagues : un parcours de
// `Set` arrivé au bout ne voit plus les ajouts, ce qui était découvert par les dernières lectures était oublié.
export async function drain<T>(items: Set<T>, parallel: number, work: (item: T) => Promise<void>): Promise<void> {
  for (let taken = 0; taken < items.size; ) {
    const wave = [...items].slice(taken).values();
    taken = items.size;
    const lane = async () => {
      for (const item of wave) await work(item);
    };
    await Promise.all(Array.from({ length: parallel }, lane));
  }
}
