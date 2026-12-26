import { matchesText } from "./catalogKeys";

// La recherche et les filtres du Stock, de la Vitrine et des Clients sans réseau (26/12) : le téléchargement garde TOUTES les
// lignes, page par page (download.ts), on les filtre ici comme le fait le serveur (productAdmin.service.ts, user.service.ts).
export type ProductHit = {
  id: number;
  name: string;
  brandId?: number | null;
  seriesId?: number | null;
  references?: string[];
  category: { slug: string };
  prices?: Record<"new" | "refurbished", { from: number } | null>;
  missing?: string[];
  newStock: number;
  refurbishedAvailable: number;
  stockedAt?: string;
};
export type CustomerHit = { id: number; firstName: string | null; lastName: string | null; email: string; phone: string | null; createdAt: string; _count: { orders: number }; references?: string[] };

export const LOCAL_SEARCH: Record<string, string> = {
  "/admin/products": "/admin/products?page=1&sort=recent",
  "/admin/customers": "/admin/customers?page=1",
};

function filterProducts(rows: ProductHit[], params: URLSearchParams): ProductHit[] {
  const q = params.get("q");
  const condition = params.get("condition") as "new" | "refurbished" | null;
  const stock = params.get("stock");
  const showcase = params.get("showcase");
  const stockOf = (row: ProductHit) => (condition === "new" ? row.newStock : condition === "refurbished" ? row.refurbishedAvailable : row.newStock + row.refurbishedAvailable);
  const found = rows.filter(
    (row) =>
      (!q || matchesText(q, [row.name, ...(row.references ?? [])])) &&
      (!params.get("category") || row.category.slug === params.get("category")) &&
      (!params.get("brand") || row.brandId === Number(params.get("brand"))) &&
      (!params.get("series") || row.seriesId === Number(params.get("series"))) &&
      (!condition || Boolean(row.prices?.[condition])) &&
      (!stock || stockOf(row) > 0 === (stock === "in")) &&
      (!showcase || ((row.missing?.length ?? 0) > 0) === (showcase === "incomplete")),
  );
  const price = (row: ProductHit, pick: (...values: number[]) => number) => {
    const values = (condition ? [condition] : (["new", "refurbished"] as const)).flatMap((state) => row.prices?.[state]?.from ?? []);
    return values.length > 0 ? pick(...values) : 0;
  };
  const orders: Record<string, (a: ProductHit, b: ProductHit) => number> = {
    "name-asc": (a, b) => a.name.localeCompare(b.name, "fr"),
    "name-desc": (a, b) => b.name.localeCompare(a.name, "fr"),
    "price-asc": (a, b) => price(a, Math.min) - price(b, Math.min),
    "price-desc": (a, b) => price(b, Math.max) - price(a, Math.max),
    "stocked-desc": (a, b) => (b.stockedAt ?? "").localeCompare(a.stockedAt ?? ""),
  };
  // Les lignes arrivent dans l'ordre « récents » ; « par gamme » reste dans cet ordre, sa règle est au serveur.
  const order = orders[params.get("sort") ?? ""];
  return order ? [...found].sort(order) : found;
}

function filterCustomers(rows: CustomerHit[], params: URLSearchParams): CustomerHit[] {
  const q = params.get("q");
  const found = rows.filter((row) => !q || matchesText(q, [`${row.firstName ?? ""} ${row.lastName ?? ""}`, row.email, row.phone, ...(row.references ?? [])]));
  const orders: Record<string, (a: CustomerHit, b: CustomerHit) => number> = {
    oldest: (a, b) => a.createdAt.localeCompare(b.createdAt),
    name: (a, b) => (a.lastName || a.firstName || "").localeCompare(b.lastName || b.firstName || "", "fr"),
    orders: (a, b) => b._count.orders - a._count.orders,
  };
  const order = orders[params.get("sort") ?? ""];
  return order ? [...found].sort(order) : found;
}

type Sold = { reference: string; fullName: string; phone: string };

// La recherche des Statistiques, sur la période gardée sans recherche : la liste seule change, comme au serveur.
export function searchHistory<History extends { orders: Sold[]; repairs: Sold[] }>(history: History, q: string): History {
  const matching = (row: Sold) => matchesText(q, [row.reference, row.fullName, row.phone]);
  return { ...history, orders: history.orders.filter(matching), repairs: history.repairs.filter(matching) };
}

// La réponse que le serveur aurait faite à `key`, à partir de toutes les lignes gardées.
export function searchLocally(key: string, rows: unknown[]) {
  const [path, query] = key.split("?");
  const params = new URLSearchParams(query);
  const found = path === "/admin/products" ? filterProducts(rows as ProductHit[], params) : filterCustomers(rows as CustomerHit[], params);
  const page = Number(params.get("page")) || 1;
  const limit = Number(params.get("limit")) || 20;
  return { data: found.slice((page - 1) * limit, page * limit), pagination: { page, limit, total: found.length, pages: Math.max(1, Math.ceil(found.length / limit)) } };
}
