import type { NextFunction, Request, Response } from "express";
import type { Role } from "../generated/prisma/client.js";
import { AppError } from "../utils/AppError.js";
import { withoutCosts } from "../utils/withoutCosts.js";

// Les droits du back-office (lot 7, 17/11 ; refaits le 13/12). Une seule table dit quels rôles ouvrent chaque route ;
// tout ce qui n'y figure pas est au Gérant (l'admin). Ainsi une route ajoutée demain sans y penser reste fermée.
export type AccessRule = {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  // L'adresse telle que la route la déclare, sans le préfixe `/admin` ; `:id` vaut un numéro.
  path: string;
  // Les rôles qui passent. L'admin passe toujours.
  roles: Role[];
  // Le `:id` peut être négatif : un client sans compte porte le numéro d'une de ses commandes, précédé d'un moins. Sans
  // cela, seul le Gérant ouvrait ses commandes (28/12).
  signedId?: true;
};

// Qui fait quoi (16/12, quatre comptes : docs/superpowers/specs/2026-12-16-quatre-comptes-design.md).
// admin = le Gérant (tout) ; store_manager = le Magasin, le PC de la caisse ; order_manager = les Commandes du site ;
// technician = l'atelier.
const STAFF: Role[] = ["technician", "order_manager", "store_manager"];
// Le comptoir : le Magasin.
const COUNTER: Role[] = ["store_manager"];
// Ceux qui ont affaire au client.
const CLIENT_DESK: Role[] = ["order_manager", "store_manager"];
// Les commandes du site : le Magasin n'en est pas dérangé.
const ORDERS: Role[] = ["order_manager"];
// La liste des commandes : ni le Magasin ni le Technicien.
const ORDER_LIST: Role[] = ["order_manager"];
// L'atelier : le technicien, et le comptoir qui reçoit et rend les appareils.
const WORKSHOP: Role[] = ["technician", "store_manager"];
// Les reprises : contrôler l'appareil et y poser des pièces. Démonter et mettre en vente sont au Gérant.
const TRADE_INS: Role[] = ["technician"];

// Ce qu'on peut REGARDER. Que des `GET`. Aucun prix d'achat ne sort jamais (voir adminAccess).
const CONSULTATION: AccessRule[] = [
  // Les listes dont les formulaires ont besoin, et les versions du hors ligne.
  ...["/models", "/models/screen-sizes", "/models/:id/colors", "/models/:id/colors/:color", "/choices", "/offline/versions"].map(
    (path): AccessRule => ({ method: "GET", path, roles: STAFF }),
  ),
  // Le catalogue et le stock : pas le technicien, qui n'a que sa page.
  ...[
    "/variants",
    "/brands",
    "/accessory-makers",
    "/gift-options",
    "/catalog",
    "/catalog/sheet",
    "/catalog/categories/:id",
    "/catalog/brands/:id",
    "/catalog/series/:id",
    "/products",
    "/products/:id",
  ].map((path): AccessRule => ({ method: "GET", path, roles: CLIENT_DESK })),
  { method: "GET", path: "/orders", roles: ORDER_LIST },
  { method: "GET", path: "/deliveries/summary", roles: ORDER_LIST },
  // Le Magasin lit toutes les commandes (27/12, demande de Mehdi) : il retrouve un client et sa garantie.
  { method: "GET", path: "/orders/:id", roles: CLIENT_DESK },
  // Les commandes d'un client, ouvertes depuis la page Clients.
  { method: "GET", path: "/customers/:id/orders", roles: CLIENT_DESK, signedId: true },
  { method: "GET", path: "/trade-ins", roles: STAFF },
];

export const ACCESS_RULES: AccessRule[] = [
  ...CONSULTATION,
  { method: "GET", path: "/cash/today", roles: CLIENT_DESK },
  { method: "POST", path: "/cash/open", roles: COUNTER },
  { method: "POST", path: "/cash/close", roles: COUNTER },
  { method: "POST", path: "/cash/reopen", roles: ["store_manager"] },
  { method: "POST", path: "/sales", roles: COUNTER },
  { method: "POST", path: "/exchanges", roles: COUNTER },
  // Une commande reçue par téléphone n'encaisse rien à la saisie.
  { method: "POST", path: "/orders", roles: CLIENT_DESK },
  // Les ventes du jour, pour rouvrir un ticket : sans total ni bénéfice.
  { method: "GET", path: "/sales/today", roles: ["store_manager"] },
  // Le client vient retirer sa réservation : on la trouve par son numéro et on la remet.
  { method: "GET", path: "/pickups/find", roles: ["order_manager", "store_manager"] },
  { method: "POST", path: "/orders/:id/pickup", roles: ["order_manager", "store_manager"] },
  { method: "GET", path: "/customers", roles: CLIENT_DESK },
  // Un téléphone repris en échange dont le modèle ou une valeur manque.
  { method: "POST", path: "/models", roles: COUNTER },
  { method: "POST", path: "/choices", roles: [...COUNTER, "technician"] },
  // L'en-tête du magasin, pour le bon de dépôt que le technicien imprime aussi.
  { method: "GET", path: "/invoice-settings", roles: [...CLIENT_DESK, "technician"] },
  // Le numéro du téléphone, pour ce qui s'enregistre sans réseau : le technicien aussi, ses réparations en ont besoin (30/12).
  { method: "POST", path: "/devices", roles: [...CLIENT_DESK, "technician"] },
  { method: "POST", path: "/orders/:id/invoice", roles: CLIENT_DESK },
  // La page Commandes. Supprimer une commande reste au Gérant.
  { method: "PATCH", path: "/orders/:id/status", roles: ORDERS },
  { method: "POST", path: "/orders/:id/baridi-number", roles: ORDERS },
  { method: "POST", path: "/orders/:id/advance", roles: ORDERS },
  { method: "POST", path: "/orders/:id/advance-received", roles: ORDERS },
  { method: "GET", path: "/orders/:id/receipt", roles: ORDERS },
  { method: "POST", path: "/orders/:id/receipt/refuse", roles: ORDERS },
  // Les photos de l'appareil montrées au client avant sa confirmation.
  { method: "GET", path: "/orders/:id/photos", roles: ORDERS },
  { method: "POST", path: "/orders/:id/photos", roles: ORDERS },
  { method: "DELETE", path: "/orders/:id/photos/:photoId", roles: ORDERS },
  { method: "POST", path: "/orders/:id/collect", roles: ORDERS },
  { method: "POST", path: "/orders/:id/return", roles: ORDERS },

  // L'atelier. QUEL passage d'étape et QUEL champ sont permis à chacun se décide dans le service (repairAccess.ts).
  { method: "GET", path: "/repairs/warranty", roles: STAFF },
  { method: "GET", path: "/repairs", roles: STAFF },
  { method: "GET", path: "/repairs/counts", roles: STAFF },
  { method: "GET", path: "/repairs/:id", roles: STAFF },
  { method: "POST", path: "/repairs", roles: WORKSHOP },
  { method: "POST", path: "/repairs/:id/status", roles: WORKSHOP },
  { method: "POST", path: "/repairs/:id/parts", roles: WORKSHOP },
  { method: "PATCH", path: "/repairs/:id", roles: WORKSHOP },
  { method: "PATCH", path: "/repairs/:id/parts/:lineId", roles: WORKSHOP },
  { method: "DELETE", path: "/repairs/:id/parts/:lineId", roles: WORKSHOP },
  { method: "POST", path: "/repairs/:id/replace", roles: COUNTER },
  // Les pièces : on les lit (prix de vente et stock). Les créer et les réapprovisionner est au Gérant.
  { method: "GET", path: "/parts", roles: STAFF },
  { method: "GET", path: "/part-categories", roles: STAFF },
  { method: "GET", path: "/part-devices", roles: STAFF },

  { method: "PATCH", path: "/trade-ins/:id", roles: TRADE_INS },
  { method: "POST", path: "/trade-ins/:id/parts", roles: TRADE_INS },
];

// Une règle laisse-t-elle passer ce rôle ?
export function ruleAllows(rule: AccessRule, role: Role): boolean {
  return role === "admin" || rule.roles.includes(role);
}

// Chaque règle devient une expression : `:id` vaut un NUMÉRO (jamais un mot : « /repairs/warranty » n'est pas une
// fiche), une barre finale est tolérée, la casse est ignorée comme dans le routeur d'Express, et l'adresse doit
// correspondre en entier (« /orders/12/status » n'est pas « /orders/:id »). Sans ces deux précisions, « /repairs/WARRANTY »
// tombait sur la règle `/repairs/:id` (ouverte au technicien) pendant qu'Express exécutait la recherche de garantie.
// Seule exception : `:color`, le nom d'une couleur, vaut un mot.
const COMPILED = ACCESS_RULES.map((rule) => ({
  rule,
  pattern: new RegExp(`^${rule.path.replace(/:color/g, "[^/]+").replace(/:[^/]+/g, rule.signedId ? "-?\\d+" : "\\d+")}/?$`, "i"),
}));

// La règle de la table qui couvre cette route, ou rien (alors la route est pour l'admin).
export function ruleFor(method: string, path: string): AccessRule | undefined {
  return COMPILED.find(({ rule, pattern }) => rule.method === method.toUpperCase() && pattern.test(path))?.rule;
}

// Le rôle peut-il appeler cette route ? Une route absente de la table est pour l'admin.
export function roleCanCall(role: Role, method: string, path: string): boolean {
  const rule = ruleFor(method, path);
  return rule ? ruleAllows(rule, role) : role === "admin";
}

// Un prix d'achat saisi dans la requête, à n'importe quelle profondeur. `null`, vide ou 0 de remise en état : rien de saisi.
const WRITTEN_COSTS = new Set(["purchasePrice", "unitCost", "currentUnitCost"]);

function writesCost(body: unknown, key = "", method = ""): boolean {
  if (body === null || typeof body !== "object") {
    if (WRITTEN_COSTS.has(key)) return body !== null && body !== "";
    // La remise en état d'une reprise déjà enregistrée ; à l'échange, le vendeur l'estime lui-même.
    return key === "repairCost" && method === "PATCH" && Number(body) > 0;
  }
  return Object.entries(body).some(([name, value]) => writesCost(value, name, method));
}

// Monté sous `/admin`, après requireAuth : `req.path` est l'adresse sans le préfixe.
export function adminAccess(req: Request, res: Response, next: NextFunction) {
  const user: { role: Role } | undefined = res.locals.user;
  if (!user) {
    throw new AppError(401, "Connexion requise");
  }
  const { role } = user;
  if (!roleCanCall(role, req.method, req.path)) {
    throw new AppError(403, "Accès refusé");
  }
  // Seul le Gérant voit et saisit les coûts (16/12) : le code des prix d'achat ne les ouvre plus à personne. Pour les
  // autres, tout ce qui sort est nettoyé ici, une seule fois, et un coût saisi est refusé.
  const owner = role === "admin";
  res.locals.seesCosts = owner;
  if (!owner) {
    if (writesCost(req.body, "", req.method)) {
      throw new AppError(403, "Seul le Gérant enregistre un prix d'achat");
    }
    const send = res.json.bind(res);
    res.json = (body) => send(withoutCosts(body));
  }
  next();
}
