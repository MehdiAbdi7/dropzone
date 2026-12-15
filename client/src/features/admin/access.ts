import type { Role } from "@/types/api";

// Ce que chaque rôle voit et modifie dans le back-office. C'est le reflet de la table de l'API
// (server/src/middlewares/access.ts) : ici on choisit seulement quoi afficher et où renvoyer. La vraie
// protection est dans l'API, qui refuse (403) toute route que le rôle n'a pas, quoi qu'affiche l'écran.
//
// Depuis le 04/12, deux questions séparées : « voir » (canAccess) et « modifier » (canEdit). Chaque rôle modifie les
// pages de son métier et regarde les autres, pour que personne n'ait un back-office vide.
//
// Depuis le 13/12 : l'admin (le « Gérant ») a tout ; le responsable magasin a tout sauf les pages sensibles ci-dessous ;
// les autres ne touchent ni à ces pages ni à l'Historique, même en consultation.
type StaffRole = Exclude<Role, "admin" | "store_manager" | "customer">;

// Au Gérant seul.
const OWNER_ONLY = ["/admin/reglages", "/admin/depenses", "/admin/comptes"];

// Les pages que chaque rôle modifie. Le tableau de bord (« /admin » seul) est à tout le personnel.
const EDITS: Record<StaffRole, string[]> = {
  seller: ["/admin/compte", "/admin/reparations", "/admin/vente", "/admin/echange", "/admin/caisse", "/admin/facture"],
  order_manager: ["/admin/compte", "/admin/vente", "/admin/livraisons", "/admin/commandes", "/admin/notifications", "/admin/facture"],
  technician: ["/admin/compte", "/admin/reparations", "/admin/pieces", "/admin/reprises"],
};

// Les pages qu'il regarde sans pouvoir les modifier.
const CATALOGUE = ["/admin/catalogue", "/admin/produits", "/admin/reprises"];
const VIEWS: Record<StaffRole, string[]> = {
  seller: [...CATALOGUE, "/admin/livraisons", "/admin/commandes", "/admin/pieces", "/admin/clients"],
  order_manager: [...CATALOGUE, "/admin/echange", "/admin/caisse", "/admin/reparations", "/admin/pieces", "/admin/clients"],
  technician: [...CATALOGUE, "/admin/vente", "/admin/echange", "/admin/livraisons", "/admin/commandes"],
};

// Sans réseau (10/12), seul le travail du magasin se modifie : ses gestes sont gardés sur l'appareil et partent au
// retour du réseau (lib/offline). Le reste (catalogue, comptes, réglages, dépenses…) se consulte seulement.
const OFFLINE_EDITS = ["/admin/vente", "/admin/echange", "/admin/livraisons", "/admin/commandes", "/admin/reparations", "/admin/caisse"];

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
  if (role === "store_manager") return under(path, "/admin") && !underAny(path, OWNER_ONLY);
  return isDashboard(path) || underAny(path, EDITS[role]);
}

export function canAccess(role: Role, path: string): boolean {
  if (canEdit(role, path)) return true;
  if (role === "customer" || role === "admin" || role === "store_manager") return false;
  return underAny(path, VIEWS[role]) && !underAny(path, ADMIN_ONLY);
}

// La première page : le tableau de bord pour tout le personnel. Là où l'on arrive après sa connexion, et où l'on
// est renvoyé quand on ouvre une page fermée.
export function homeFor(role: Role): string {
  return isBackOffice(role) ? "/admin" : "/compte";
}
