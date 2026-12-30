import { canAccess, canEdit } from "@/features/admin/access";
import { TYPES, parseHistoryView, shiftView, viewRange, type HistoryView } from "@/features/admin/history/historyView";
import { algiersDate } from "@/lib/algiersTime";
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
  "/admin/magasin",
  "/admin/statistiques",
  "/admin/clients",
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

// Les écrans de travail, gardés dès l'ouverture sans qu'on demande rien (public/sw.js).
const WORK_SCREENS = ["/admin/vente", "/admin/echange", "/admin/reparations", "/admin/livraisons", "/admin/commandes", "/admin/pieces"];
export const workScreensFor = (role: Role): string[] => screensFor(role).filter((screen) => WORK_SCREENS.includes(screen));

// Les périodes des Statistiques (26/12) : Jour, 7 jours, Mois et Année, hier et le mois d'avant, et chaque canal sur le mois.
// Pour chacune, ce que la page demande : la période, celle d'avant (les écarts) et les graphiques.
function statisticsReads(today: string): string[] {
  const month = parseHistoryView({ get: () => null }, today);
  const day = { ...month, kind: "day" as const };
  const views: HistoryView[] = [day, shiftView(day, -1), { ...month, kind: "week" }, { ...month, kind: "year" }, month, shiftView(month, -1)];
  views.push(...TYPES.map((type) => ({ ...month, type })));
  return views.flatMap((view) => {
    const tab = view.type ? `&type=${view.type}` : "";
    const range = ({ from, to }: { from: string; to: string }) => `from=${from}&to=${to}`;
    const shown = viewRange(view);
    return [
      `/admin/history?${range(shown)}&full=true${tab}`,
      `/admin/history?${range(viewRange(shiftView(view, -1)))}${tab}`,
      `/admin/statistics?${range(shown)}${tab}`,
    ];
  });
}

// Les commandes, les réparations, la caisse du jour et le sélecteur de produits ont leur propre tournée (catalog.ts) :
// ici, seulement ce que les autres écrans demandent. `today` : « AAAA-MM-JJ », l'heure d'Alger.
export function readsFor(role: Role, today: string): string[] {
  const reads: string[] = [];
  const when = (allowed: boolean, ...urls: string[]) => {
    if (allowed) reads.push(...urls);
  };
  const month = periodRange("month", today);
  const before = periodRange("month", shiftPeriod("month", today, -1));

  // La barre du haut.
  reads.push("/store/online-orders");
  // Le tableau de bord, un par rôle.
  when(role === "admin", "/admin/stats", "/admin/stats/overview?days=7", "/admin/stats/overview?days=30", "/admin/parts");
  when(role === "store_manager", "/admin/sales/today");
  // La vente (formulaire de commande).
  when(canEdit(role, "/admin/vente"), "/store/hours", "/store/reservation");
  when(canAccess(role, "/admin/clients"), "/admin/customers?page=1");
  when(canAccess(role, "/admin/statistiques"), ...statisticsReads(today));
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
  when(canAccess(role, "/admin/reprises"), "/admin/trade-ins?status=pending", "/colors", "/admin/choices", "/admin/models");
  when(role === "admin", "/stage", "/admin/accounts", "/admin/store/reservation");
  return [...new Set(reads)];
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
// `since` (« AAAA-MM-JJ ») : les ventes plus anciennes ne sont pas téléchargées une par une.
// `role` : la Vitrine et le journal des pièces sont au Gérant, inutile de les télécharger aux autres (30/12).
export function followUps(url: string, body: unknown, since = "", role: Role = "admin"): Followed {
  const found: Followed = { reads: [], screens: [], photos: [] };
  const path = url.split("?")[0];
  const each = (ids: Ids, read: (id: number) => string) => found.reads.push(...ids.map(({ id }) => read(id)));

  if (path === "/admin/products") {
    const list = body as Listed;
    found.reads.push(...nextPage(url, list.pagination));
    each(list.data, (id) => `/admin/products/${id}`);
    found.screens.push(...list.data.map(({ id }) => `/admin/produits/${id}`));
    for (const { image } of list.data) if (image) found.photos.push(image);
  } else if (/^\/admin\/products\/\d+$/.test(path)) {
    // La fiche : ses photos, et les couleurs de son modèle (« Couleurs et photos » restait sur « Chargement… »).
    const { deviceModel, images = [] } = (body as { data: { deviceModel: { id: number } | null; images?: { url: string }[] } }).data;
    if (deviceModel) found.reads.push(`/admin/models/${deviceModel.id}/colors`);
    found.photos.push(...images.map((image) => image.url));
  } else if (/^\/admin\/models\/\d+\/colors$/.test(path)) {
    const { colors = [] } = (body as { data: { colors?: { photoUrl: string | null }[] } }).data;
    for (const { photoUrl } of colors ?? []) if (photoUrl) found.photos.push(photoUrl);
  } else if (path === "/admin/history" || /^\/admin\/customers\/-?\d+\/orders$/.test(path)) {
    // Les ventes des derniers jours s'ouvrent : leur fenêtre porte le ticket et la garantie. Au-delà, il faut du réseau
    // (26/12, demande de Mehdi : un téléchargement court). Les commandes en cours sont gardées à part (catalog.ts).
    const { orders = [] } = (body as { data: { orders?: { id: number; createdAt?: string; saleAt?: string | null }[] } }).data;
    const recent = orders.filter(({ saleAt, createdAt }) => {
      const sold = saleAt ?? createdAt;
      return !sold || algiersDate(new Date(sold)) >= since;
    });
    found.reads.push(...recent.map(({ id }) => `/admin/orders/${id}`));
  } else if (/^\/admin\/orders\/\d+$/.test(path)) {
    const { items = [] } = (body as { data: { items?: { image?: string | null }[] } }).data;
    for (const { image } of items) if (image) found.photos.push(image);
  } else if (path === "/admin/parts" && role === "admin") {
    each((body as { data: Ids }).data, (id) => `/admin/parts/${id}/movements`);
  } else if (path === "/admin/models" && canAccess(role, "/admin/produits")) {
    // Même un modèle sans fiche se choisit pour une reprise : ses couleurs et leurs photos.
    each((body as { data: Ids }).data, (id) => `/admin/models/${id}/colors`);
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
    // Les anciennes pages du Rangement ne sont plus que des renvois vers Produits et stock : leurs données, pas leurs écrans.
    each((body as { data: Ids }).data, (id) => `/admin/catalog/categories/${id}`);
  } else if (/^\/admin\/catalog\/categories\/\d+$/.test(path)) {
    // Accessoires : une « marque » est un type, ses produits se retrouvent dans la liste entière (localSearch.ts).
    const { category, brands } = (body as { data: { category: { kind: string }; brands: Ids } }).data;
    if (category.kind !== "accessory") each(brands, (id) => `/admin/catalog/brands/${id}`);
  } else if (/^\/admin\/catalog\/brands\/\d+$/.test(path) && role === "admin") {
    each((body as { data: { series: Ids } }).data.series, (id) => `/admin/catalog/series/${id}`);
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
