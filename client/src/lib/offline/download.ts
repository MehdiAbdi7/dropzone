import { canAccess, canEdit } from "@/features/admin/access";
import { TYPES, parseHistoryView, shiftView, viewRange, type HistoryView } from "@/features/admin/history/historyView";
import { algiersDate } from "@/lib/algiersTime";
import { periodRange, shiftPeriod } from "@/lib/period";
import type { Role } from "@/types/api";
import { DELIVERY_PATHS } from "./catalogKeys";
import { ORDER_LISTS } from "./overlayOrders";

// « Télécharger le back-office » (10/12), partie sans navigateur : quels écrans et quelles données garder pour un rôle.
// Les adresses doivent être celles que les écrans demandent à leur ouverture : c'est sous elles qu'ils les reliront.

// Les écrans à adresse fixe.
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

// Les fiches (produit, commande) sont toutes le même écran : une seule est gardée, sous ce numéro que rien ne porte, et le
// service worker y met le numéro demandé (public/sw.js, répété là-bas). Avant le 30/12 : un écran par produit, environ 500.
const SHEETS = ["/admin/produits/999999999", "/admin/commandes/999999999"];

export const screensFor = (role: Role): string[] => [...SCREENS, ...SHEETS].filter((screen) => canAccess(role, screen));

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

// Les commandes, les réparations, la caisse du jour et le sélecteur de produits ont leurs propres lectures de départ
// (`orderReads`, `REPAIR_READS`, `PICKER_READS`) : ici, seulement ce que les autres écrans demandent. `today` : « AAAA-MM-JJ », l'heure d'Alger.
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
  // Les reprises et leurs couleurs : le technicien les voit sans avoir le catalogue (`PICKER_READS` les prend pour les autres).
  when(canAccess(role, "/admin/reprises"), "/admin/trade-ins?status=pending", "/colors", "/admin/choices", "/admin/models");
  when(role === "admin", "/stage", "/admin/accounts", "/admin/store/reservation");
  return [...new Set(reads)];
}

// Le sélecteur de produits, comme le vendeur le parcourt : catégories, séries, modèles, appareils (`followUps` descend).
export const PICKER_READS = ["/categories", "/colors"];

// Les réparations en cours : les deux onglets, celles rendues aujourd'hui et les compteurs.
export const REPAIR_READS = ["/admin/repairs/counts", "/admin/repairs?stage=new", "/admin/repairs?stage=ongoing", "/admin/repairs?stage=today"];

// Les commandes à traiter, les ventes récentes et la caisse du jour. Le technicien n'en a rien : l'API les lui refuse (16/12).
export function orderReads(role: Role): string[] {
  if (role === "technician") return [];
  const till = ["/admin/cash/today", "/admin/invoice-settings"];
  // Le Magasin n'est pas dérangé par les commandes du site : ses ventes du jour à la place.
  return canAccess(role, "/admin/commandes") ? [...till, ...DELIVERY_PATHS, ...ORDER_LISTS] : [...till, "/admin/sales/today"];
}

type Ids = { id: number }[];
type Listed = { data: Ids; pagination: { page: number; pages: number } };

// Les commandes qui peuvent encore avancer.
const OPEN_ORDERS = ["pending", "confirmed", "shipped", "delivered", "reserved"];

// Les autres pages d'une liste, toutes demandées dès la première : l'une après l'autre, elles faisaient attendre.
function otherPages(url: string, { page, pages }: Listed["pagination"]): string[] {
  if (page !== 1) return [];
  const [path, query] = url.split("?");
  return Array.from({ length: Math.max(0, pages - 1) }, (_page, index) => {
    const params = new URLSearchParams(query);
    params.set("page", String(index + 2));
    params.sort();
    return `${path}?${params}`;
  });
}

// Ce qu'une réponse fait découvrir : les autres pages, les fiches, les niveaux du catalogue.
// `since` (« AAAA-MM-JJ ») : les ventes plus anciennes ne sont pas téléchargées une par une.
// `role` : ce que l'API lui refuse n'est pas demandé (la Vitrine et le journal des pièces sont au Gérant, 30/12).
export function followUps(url: string, body: unknown, since = "", role: Role = "admin"): string[] {
  const path = url.split("?")[0];
  const each = (ids: Ids, read: (id: number) => string) => ids.map(({ id }) => read(id));
  // Le technicien choisit un modèle et sa couleur, mais l'API lui refuse les appareils en vente.
  const sells = canAccess(role, "/admin/produits");
  const variants = (query: Record<string, string>) => (sells ? [`/admin/variants?${new URLSearchParams(query)}`] : []);

  if (path === "/categories") {
    const { data } = body as { data: { slug: string; kind: string; productCount: number }[] };
    return data
      .filter((one) => one.productCount > 0 || one.kind !== "accessory")
      .flatMap(({ slug, kind }) => [
        // Les 200 premiers appareils : de quoi chercher au clavier sans réseau.
        ...variants({ category: slug, limit: "200" }),
        // Les accessoires se choisissent par type (Coques, Chargeurs…).
        ...(kind === "accessory" ? [`/accessories/${slug}`] : []),
        `/series?category=${encodeURIComponent(slug)}`,
      ]);
  }
  if (path.startsWith("/accessories/")) {
    const { types } = (body as { data: { types: { slug: string }[] } }).data;
    return types.flatMap((type) => variants({ category: path.split("/")[2], type: type.slug, limit: "200" }));
  }
  if (path === "/series") {
    const category = new URLSearchParams(url.split("?")[1]).get("category");
    const { data } = body as { data: { brand: { slug: string }; series: { slug: string }[] }[] };
    return data.flatMap((group) => group.series.map((series) => `/series/${category}/${group.brand.slug}/${series.slug}`));
  }
  if (path.startsWith("/series/")) {
    // Tous les modèles de la série, en vente ou non : chaque écran du sélecteur a ainsi sa réponse gardée.
    const { models } = (body as { data: { models: { name: string }[] } }).data;
    return models.flatMap((model) => variants({ category: path.split("/")[2], limit: "200", q: model.name }));
  }
  if (path === "/admin/repairs") return each((body as { data: Ids }).data, (id) => `/admin/repairs/${id}`);
  if (path === "/admin/orders") {
    const { data } = body as { data: { id: number; status: string }[] };
    return each(data.filter((order) => OPEN_ORDERS.includes(order.status)), (id) => `/admin/orders/${id}`);
  }
  if (/^\/admin\/orders\/\d+$/.test(path)) {
    // Les photos de l'appareil et le reçu BaridiMob : à qui traite les commandes (30/12).
    const { photos, receipt } = (body as { data: { photos?: unknown[]; receipt?: unknown } }).data;
    if (!canAccess(role, "/admin/commandes")) return [];
    return [...(photos?.length ? [`${path}/photos`] : []), ...(receipt ? [`${path}/receipt`] : [])];
  }
  if (path === "/admin/sales/today") return each((body as { data: { orders: Ids } }).data.orders, (id) => `/admin/orders/${id}`);
  if (path === "/admin/products") {
    const list = body as Listed;
    return [...otherPages(url, list.pagination), ...each(list.data, (id) => `/admin/products/${id}`)];
  }
  if (/^\/admin\/products\/\d+$/.test(path)) {
    // Les couleurs de son modèle (« Couleurs et photos » restait sur « Chargement… »).
    const { deviceModel } = (body as { data: { deviceModel: { id: number } | null } }).data;
    return deviceModel ? [`/admin/models/${deviceModel.id}/colors`] : [];
  }
  if (path === "/admin/history" || /^\/admin\/customers\/-?\d+\/orders$/.test(path)) {
    // Les ventes des derniers jours s'ouvrent : leur fenêtre porte le ticket et la garantie. Au-delà, il faut du réseau
    // (26/12, demande de Mehdi : un téléchargement court). Les commandes en cours sont gardées à part (`orderReads`).
    const { orders = [] } = (body as { data: { orders?: { id: number; createdAt?: string; saleAt?: string | null }[] } }).data;
    const recent = orders.filter(({ saleAt, createdAt }) => {
      const sold = saleAt ?? createdAt;
      return !sold || algiersDate(new Date(sold)) >= since;
    });
    return each(recent, (id) => `/admin/orders/${id}`);
  }
  if (path === "/admin/parts" && role === "admin") return each((body as { data: Ids }).data, (id) => `/admin/parts/${id}/movements`);
  // Même un modèle sans fiche se choisit pour une reprise : ses couleurs et leurs photos.
  if (path === "/admin/models" && sells) return each((body as { data: Ids }).data, (id) => `/admin/models/${id}/colors`);
  if (path === "/admin/trade-ins") {
    // Chaque reprise en attente propose les couleurs de son modèle.
    const { data } = body as { data: { deviceModel: { id: number } | null }[] };
    return data.flatMap(({ deviceModel }) => (deviceModel ? [`/admin/models/${deviceModel.id}/colors`] : []));
  }
  if (path === "/admin/customers") {
    // La fenêtre d'un client : ses commandes, et celles sans compte avec son numéro.
    const list = body as Listed;
    return [...otherPages(url, list.pagination), ...each(list.data, (id) => `/admin/customers/${id}/orders`)];
  }
  if (path === "/admin/catalog") return each((body as { data: Ids }).data, (id) => `/admin/catalog/categories/${id}`);
  if (/^\/admin\/catalog\/categories\/\d+$/.test(path)) {
    // Accessoires : une « marque » est un type, ses produits se retrouvent dans la liste entière (localSearch.ts).
    const { category, brands } = (body as { data: { category: { kind: string }; brands: Ids } }).data;
    return category.kind === "accessory" ? [] : each(brands, (id) => `/admin/catalog/brands/${id}`);
  }
  if (/^\/admin\/catalog\/brands\/\d+$/.test(path) && role === "admin") {
    return each((body as { data: { series: Ids } }).data.series, (id) => `/admin/catalog/series/${id}`);
  }
  return [];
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
