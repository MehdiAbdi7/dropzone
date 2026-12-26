import type { Role } from "@/types/api";

// Ce que chaque rôle voit et modifie dans le back-office. C'est le reflet de la table de l'API
// (server/src/middlewares/access.ts) : ici on choisit seulement quoi afficher et où renvoyer. La vraie
// protection est dans l'API, qui refuse (403) toute route que le rôle n'a pas, quoi qu'affiche l'écran.
//
// Depuis le 04/12, deux questions séparées : « voir » (canAccess) et « modifier » (canEdit). Chaque rôle modifie les
// pages de son métier et regarde les autres, pour que personne n'ait un back-office vide.
//
// Depuis le 16/12, quatre comptes (docs/superpowers/specs/2026-12-16-quatre-comptes-design.md) : l'admin (le « Gérant »)
// a tout ; `store_manager` est le Magasin (le PC de la caisse) ; `order_manager` les Commandes du site ; `technician`
// l'atelier, qui n'a que sa page. `seller` n'est plus proposé à la création.
type StaffRole = Exclude<Role, "admin" | "customer">;

// Les pages que chaque rôle modifie.
const EDITS: Record<StaffRole, string[]> = {
  store_manager: ["/admin/compte", "/admin/vente", "/admin/echange", "/admin/reparations", "/admin/facture", "/admin/magasin"],
  seller: ["/admin/compte", "/admin/reparations", "/admin/vente", "/admin/echange", "/admin/facture"],
  order_manager: ["/admin/compte", "/admin/vente", "/admin/livraisons", "/admin/commandes", "/admin/notifications", "/admin/facture"],
  technician: ["/admin/compte", "/admin/reparations", "/admin/reprises"],
};

// Les pages qu'il regarde sans pouvoir les modifier.
const CATALOGUE = ["/admin/catalogue", "/admin/produits", "/admin/reprises"];
const VIEWS: Record<StaffRole, string[]> = {
  store_manager: ["/admin/catalogue", "/admin/produits", "/admin/pieces", "/admin/clients"],
  seller: [...CATALOGUE, "/admin/livraisons", "/admin/commandes", "/admin/pieces", "/admin/clients"],
  order_manager: [...CATALOGUE, "/admin/echange", "/admin/reparations", "/admin/pieces", "/admin/clients"],
  technician: ["/admin/pieces"],
};

// Le Magasin et le Technicien n'ont pas de tableau de bord (ni chiffres à montrer sur le PC de la caisse, ni autre page que
// l'atelier) : ils arrivent sur leur travail.
const HOMES: Partial<Record<Role, string>> = { store_manager: "/admin/vente", technician: "/admin/reparations" };

// Sans réseau (10/12), seul le travail du magasin se modifie : ses gestes sont gardés sur l'appareil et partent au
// retour du réseau (lib/offline). Le reste (catalogue, comptes, réglages, dépenses…) se consulte seulement.
const OFFLINE_EDITS = ["/admin/vente", "/admin/echange", "/admin/livraisons", "/admin/commandes", "/admin/reparations"];

export const editableOffline = (path: string): boolean => underAny(path, OFFLINE_EDITS);

// Une page de création n'a rien à montrer en consultation : elle reste à qui peut créer.
const ADMIN_ONLY = ["/admin/produits/nouveau"];

// Un chemin est sous une page si c'est elle ou l'un de ses sous-chemins : « /admin/vente-x » n'est pas
// « /admin/vente ».
const under = (path: string, page: string) => path === page || path.startsWith(`${page}/`);
const underAny = (path: string, pages: string[]) => pages.some((page) => under(path, page));
const isDashboard = (path: string) => path === "/admin" || path === "/admin/";

export const isBackOffice = (role: Role) => role !== "customer";

export function canEdit(role: Role, path: string): boolean {
  if (role === "customer") return false;
  if (role === "admin") return under(path, "/admin");
  return (isDashboard(path) && !HOMES[role]) || underAny(path, EDITS[role]);
}

export function canAccess(role: Role, path: string): boolean {
  if (canEdit(role, path)) return true;
  if (role === "customer" || role === "admin") return false;
  return underAny(path, VIEWS[role]) && !underAny(path, ADMIN_ONLY);
}

// La première page : où l'on arrive après sa connexion, et où l'on est renvoyé quand on ouvre une page fermée.
export function homeFor(role: Role): string {
  return isBackOffice(role) ? (HOMES[role] ?? "/admin") : "/compte";
}
