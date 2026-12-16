import type { NextFunction, Request, Response } from "express";
import type { Role } from "../generated/prisma/client.js";
import { AppError } from "../utils/AppError.js";
import { isUnlockValid } from "../modules/costPin/costPin.service.js";
import { OWNER_KEYS, TECHNICIAN_COST_KEYS, withoutCosts, withoutKeys } from "../utils/withoutCosts.js";

// Les droits du back-office (lot 7, 17/11 ; refaits le 13/12). Une seule table dit quels rôles ouvrent chaque route ;
// tout ce qui n'y figure pas est au Gérant (l'admin). Ainsi une route ajoutée demain sans y penser reste fermée.
export type AccessRule = {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  // L'adresse telle que la route la déclare, sans le préfixe `/admin` ; `:id` vaut un numéro.
  path: string;
  // Les rôles qui passent. L'admin passe toujours.
  roles: Role[];
  // Les rôles qui gardent le prix d'achat (`unitCost`, `purchasePrice`, `partsCost`) dans la réponse de cette route :
  // le technicien voit le prix d'achat des pièces. Le bénéfice et la marge restent toujours retirés.
  costFor?: Role[];
};

// Qui fait quoi (13/12). Des listes explicites et plus d'escalier : le responsable des commandes ne fait plus le travail
// du vendeur, il le consulte seulement. L'admin (le « Gérant ») passe toujours.
// La consultation (04/12) : aucun compte du personnel ne doit avoir un back-office vide.
const STAFF: Role[] = ["technician", "seller", "order_manager", "store_manager"];
// Le comptoir : le vendeur et le responsable magasin.
const COUNTER: Role[] = ["seller", "store_manager"];
// Les clients, les documents : tous ceux qui ont affaire au client.
const CLIENT_DESK: Role[] = ["seller", "order_manager", "store_manager"];
// Les commandes qui arrivent.
const ORDERS: Role[] = ["order_manager", "store_manager"];
// L'atelier : le technicien, et le comptoir qui reçoit et rend les appareils.
const WORKSHOP: Role[] = ["technician", "seller", "store_manager"];
const PART_EDITORS: Role[] = ["technician", "store_manager"];
// Le reste du travail du magasin et tout l'Historique.
const SHOP: Role[] = ["store_manager"];
// Les reprises (14/12) : le technicien remet les appareils en état, il a la page en entier comme le responsable magasin.
const TRADE_INS: Role[] = ["technician", "store_manager"];

// Les pages que tout le personnel peut REGARDER. Que des `GET` : écrire reste à ceux dont c'est le métier. Les coûts
// sont retirés plus bas.
const CONSULTATION: AccessRule[] = [
  { method: "GET", path: "/variants", roles: STAFF },
  ...[
    "/models",
    "/models/screen-sizes",
    "/models/:id/colors",
    "/models/:id/colors/:color",
    "/choices",
    "/brands",
    "/accessory-makers",
    "/gift-options",
    "/catalog",
    // La feuille imprimée du catalogue (07/12) : les prix d'achat en sont retirés pour tout non-admin.
    "/catalog/sheet",
    "/catalog/categories/:id",
    "/catalog/brands/:id",
    "/catalog/series/:id",
    "/products",
    "/products/:id",
    "/orders",
    "/orders/:id",
    "/deliveries/summary",
    // Les versions du hors ligne (13/12) : « Télécharger le back-office » est ouvert à tout le personnel.
    "/offline/versions",
  ].map((path): AccessRule => ({ method: "GET", path, roles: STAFF })),
  // Les reprises : le technicien voit ce que l'appareil a coûté, pour démonter et calculer la perte (14/12).
  { method: "GET", path: "/trade-ins", roles: STAFF, costFor: ["technician"] },
];

export const ACCESS_RULES: AccessRule[] = [
  ...CONSULTATION,
  // La caisse : le comptoir l'ouvre et la ferme, le responsable des commandes la consulte.
  { method: "GET", path: "/cash/today", roles: CLIENT_DESK },
  { method: "POST", path: "/cash/open", roles: COUNTER },
  { method: "POST", path: "/cash/close", roles: COUNTER },
  { method: "POST", path: "/sales", roles: COUNTER },
  { method: "POST", path: "/exchanges", roles: COUNTER },
  // Une commande reçue par téléphone (19/11) est saisie au comptoir, aussi par le responsable des commandes (15/12) :
  // elle n'encaisse rien à la saisie.
  { method: "POST", path: "/orders", roles: CLIENT_DESK },
  // Les clients, et le téléphone repris en échange (04/12) : ajouter un modèle ou une valeur qui manque.
  { method: "GET", path: "/customers", roles: CLIENT_DESK },
  { method: "POST", path: "/models", roles: COUNTER },
  // Une valeur qui manque s'ajoute aussi en modifiant la fiche d'une reprise, donc par le technicien.
  { method: "POST", path: "/choices", roles: [...COUNTER, "technician"] },
  // Le code des prix d'achat (27/11) : tout le back-office sait si un code existe et peut le taper. Le régler ou le
  // retirer reste au Gérant : ces routes ne sont pas dans la table.
  { method: "GET", path: "/cost-pin", roles: STAFF },
  { method: "POST", path: "/cost-pin/verify", roles: STAFF },
  // Lire les réglages de facture sert à imprimer les documents ; les changer est au Gérant (page Réglages).
  { method: "GET", path: "/invoice-settings", roles: CLIENT_DESK },
  // Un téléphone du personnel reçoit son numéro (H1, H2…) une fois, pour numéroter ses saisies hors ligne (09/12).
  { method: "POST", path: "/devices", roles: CLIENT_DESK },
  // Un vendeur n'ouvre que la facture d'une vente ou d'un échange du comptoir : le service le vérifie.
  { method: "POST", path: "/orders/:id/invoice", roles: CLIENT_DESK },
  // La page Commandes. Supprimer une commande reste au Gérant.
  { method: "PATCH", path: "/orders/:id/status", roles: ORDERS },
  { method: "POST", path: "/orders/:id/pickup", roles: ORDERS },
  { method: "POST", path: "/orders/:id/baridi-number", roles: ORDERS },
  { method: "POST", path: "/orders/:id/advance-received", roles: ORDERS },
  { method: "GET", path: "/orders/:id/receipt", roles: ORDERS },
  { method: "POST", path: "/orders/:id/receipt/refuse", roles: ORDERS },
  { method: "POST", path: "/orders/:id/collect", roles: ORDERS },
  { method: "POST", path: "/orders/:id/return", roles: ORDERS },

  // L'atelier (cahier §11 et §14). QUEL passage d'étape et QUEL champ sont permis à chacun se décide dans le service
  // (repairAccess.ts). Supprimer une fiche reste au Gérant.
  { method: "GET", path: "/repairs/warranty", roles: STAFF, costFor: ["technician"] },
  { method: "GET", path: "/repairs", roles: STAFF, costFor: ["technician"] },
  { method: "GET", path: "/repairs/counts", roles: STAFF, costFor: ["technician"] },
  { method: "GET", path: "/repairs/:id", roles: STAFF, costFor: ["technician"] },
  { method: "POST", path: "/repairs", roles: WORKSHOP, costFor: ["technician"] },
  { method: "POST", path: "/repairs/:id/status", roles: WORKSHOP, costFor: ["technician"] },
  { method: "POST", path: "/repairs/:id/parts", roles: WORKSHOP, costFor: ["technician"] },
  { method: "PATCH", path: "/repairs/:id", roles: WORKSHOP, costFor: ["technician"] },
  { method: "PATCH", path: "/repairs/:id/parts/:lineId", roles: WORKSHOP, costFor: ["technician"] },
  { method: "DELETE", path: "/repairs/:id/parts/:lineId", roles: WORKSHOP, costFor: ["technician"] },
  // Remplacer l'appareil sous garantie : un geste de vente, l'argent et la reprise en dépendent.
  { method: "POST", path: "/repairs/:id/replace", roles: COUNTER },
  // Les pièces : tout le monde les lit pour un devis ; le technicien et le responsable magasin les tiennent.
  { method: "GET", path: "/parts", roles: STAFF, costFor: ["technician"] },
  { method: "GET", path: "/part-categories", roles: STAFF },
  { method: "GET", path: "/part-devices", roles: STAFF },
  { method: "GET", path: "/parts/:id/movements", roles: PART_EDITORS, costFor: ["technician"] },
  { method: "POST", path: "/parts", roles: PART_EDITORS, costFor: ["technician"] },
  { method: "POST", path: "/parts/:id/arrivals", roles: PART_EDITORS, costFor: ["technician"] },
  { method: "PATCH", path: "/parts/:id", roles: PART_EDITORS, costFor: ["technician"] },

  // Les reprises : modifier la fiche, poser une pièce, démonter, mettre en vente.
  { method: "PATCH", path: "/trade-ins/:id", roles: TRADE_INS },
  // Le technicien saisit le prix d'achat des pièces qu'il récupère (`costFor`).
  { method: "POST", path: "/trade-ins/:id/dismantle", roles: TRADE_INS, costFor: ["technician"] },
  { method: "POST", path: "/trade-ins/:id/parts", roles: TRADE_INS },
  { method: "POST", path: "/trade-ins/:id/publish", roles: TRADE_INS },

  // Le responsable magasin : le reste du travail du magasin. Jamais les comptes, le code, les Réglages, les Dépenses,
  // ni la suppression d'une commande, d'un produit, d'une marque, d'une série, d'un modèle ou d'une catégorie.
  // Le même tableau de bord que le Gérant (14/12) ; le bénéfice reste derrière le code.
  { method: "GET", path: "/stats", roles: SHOP },
  { method: "GET", path: "/stats/overview", roles: SHOP },
  { method: "GET", path: "/history", roles: SHOP },
  { method: "GET", path: "/statistics", roles: SHOP },
  { method: "GET", path: "/variants/:id/arrivals", roles: SHOP },
  { method: "POST", path: "/cash/reopen", roles: SHOP },
  { method: "POST", path: "/products", roles: SHOP },
  { method: "POST", path: "/products/:id/images", roles: SHOP },
  { method: "POST", path: "/variants/:id/arrivals", roles: SHOP },
  { method: "POST", path: "/variants/:id/media", roles: SHOP },
  { method: "POST", path: "/variants/:id/media/story", roles: SHOP },
  { method: "POST", path: "/categories", roles: SHOP },
  { method: "POST", path: "/categories/:id/brands", roles: SHOP },
  { method: "POST", path: "/brands/:id/logo", roles: SHOP },
  { method: "POST", path: "/brands/:id/makers", roles: SHOP },
  { method: "POST", path: "/brands/:id/series", roles: SHOP },
  { method: "POST", path: "/series/:id/cover", roles: SHOP },
  { method: "POST", path: "/models/:id/variants", roles: SHOP },
  { method: "POST", path: "/models/:id/colors/:color/photo", roles: SHOP },
  { method: "POST", path: "/accessory-makers/:id/logo", roles: SHOP },
  { method: "POST", path: "/choice-lists", roles: SHOP },
  { method: "POST", path: "/stage/:stage/:slot/photo", roles: SHOP },
  { method: "POST", path: "/parts/:id/corrections", roles: SHOP },
  { method: "POST", path: "/part-categories", roles: SHOP },
  { method: "PATCH", path: "/orders/:id", roles: SHOP },
  { method: "PATCH", path: "/products/:id", roles: SHOP },
  { method: "PATCH", path: "/categories/:id", roles: SHOP },
  { method: "PATCH", path: "/brands/:id", roles: SHOP },
  { method: "PATCH", path: "/series/:id", roles: SHOP },
  { method: "PATCH", path: "/models/:id", roles: SHOP },
  { method: "PATCH", path: "/accessory-makers/:id", roles: SHOP },
  { method: "PATCH", path: "/choices/:id", roles: SHOP },
  { method: "PATCH", path: "/choice-lists/:id", roles: SHOP },
  { method: "PATCH", path: "/stage/:stage/:slot/label", roles: SHOP },
  { method: "PATCH", path: "/part-categories/:id", roles: SHOP },
  { method: "PUT", path: "/products/:id/main-image", roles: SHOP },
  { method: "PUT", path: "/variants/:id/media/order", roles: SHOP },
  { method: "PUT", path: "/series/:id/models", roles: SHOP },
  { method: "PUT", path: "/stage/:stage/layout", roles: SHOP },
  { method: "DELETE", path: "/products/:id/images/:imageId", roles: SHOP },
  { method: "DELETE", path: "/variants/:id/media/:mediaId", roles: SHOP },
  { method: "DELETE", path: "/models/:id/colors/:color/photo", roles: SHOP },
  { method: "DELETE", path: "/accessory-makers/:id", roles: SHOP },
  { method: "DELETE", path: "/choices/:id", roles: SHOP },
  { method: "DELETE", path: "/choice-lists/:id", roles: SHOP },
  { method: "DELETE", path: "/stage/:stage/:slot/photo", roles: SHOP },
  { method: "DELETE", path: "/part-categories/:id", roles: SHOP },
  { method: "DELETE", path: "/parts/:id", roles: SHOP },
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
  pattern: new RegExp(`^${rule.path.replace(/:color/g, "[^/]+").replace(/:[^/]+/g, "\\d+")}/?$`, "i"),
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
export async function adminAccess(req: Request, res: Response, next: NextFunction) {
  const user: { id: number; role: Role } | undefined = res.locals.user;
  if (!user) {
    throw new AppError(401, "Connexion requise");
  }
  const { id, role } = user;
  if (!roleCanCall(role, req.method, req.path)) {
    throw new AppError(403, "Accès refusé");
  }
  // Seul le Gérant reçoit les coûts d'office. Les autres les reçoivent avec le laissez-passer du code (13/12) ; sans lui,
  // tout ce qui sort est nettoyé ici, une seule fois, et un coût saisi est refusé. Le technicien garde le prix d'achat des
  // pièces (`costFor`), qu'il voit et saisit dans son atelier.
  const token = req.get("X-Cost-Unlock");
  const unlocked = role === "admin" || (token !== undefined && (await isUnlockValid(token, id)));
  res.locals.seesCosts = unlocked;
  if (role !== "admin") {
    const keepsPartCosts = ruleFor(req.method, req.path)?.costFor?.includes(role) ?? false;
    if (!unlocked && !keepsPartCosts && writesCost(req.body, "", req.method)) {
      throw new AppError(403, "Tape le code des prix d'achat avant d'enregistrer ce prix");
    }
    const send = res.json.bind(res);
    res.json = (body) =>
      send(unlocked ? withoutKeys(body, OWNER_KEYS) : withoutCosts(body, keepsPartCosts ? TECHNICIAN_COST_KEYS : undefined));
  }
  next();
}
