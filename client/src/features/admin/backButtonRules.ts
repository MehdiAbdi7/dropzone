// Les règles du bouton retour du back-office, sans React : on peut les tester seules (backButtonRules.test.ts).
//
// Depuis le 02/12 (demande de Mehdi), le bouton ne rejoue plus l'historique du navigateur : il remonte d'une étape DANS la
// page affichée (Série → Marque → Catégorie → Catalogue), quel que soit le chemin parcouru pour y arriver. Sur la première
// page d'une section il n'y a pas d'étape avant : pas de bouton.
import type { Crumb } from "@/features/shop/Breadcrumb";
import type { Role } from "@/types/api";
import { canAccess } from "./access";

// Une étape précédente : une adresse, ou une action quand l'étape est interne à la page (le choix d'un nouveau produit).
export type BackStep = string | (() => void);

// La règle par l'adresse seule, pour les pages qui n'annoncent rien (ou pas encore : leurs données se chargent).
const PARENTS: { page: RegExp; parent: string }[] = [
  { page: /^\/admin\/catalogue\/.+/, parent: "/admin/catalogue" },
  { page: /^\/admin\/produits\/.+/, parent: "/admin/produits" },
  { page: /^\/admin\/facture\/.+/, parent: "/admin/statistiques" },
  { page: /^\/admin\/commandes\/.+/, parent: "/admin/livraisons" },
];

export function parentPath(pathname: string): string | null {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return PARENTS.find((rule) => rule.page.test(clean))?.parent ?? null;
}

// Le fil affiché sous le titre dit déjà où l'on est : l'étape précédente est son dernier lien avant la page en cours.
export function parentFromTrail(trail: Crumb[]): string | null {
  return trail.slice(0, -1).findLast((item) => item.href)?.href ?? null;
}

// Où mène le bouton : ce que la page annonce, sinon la règle par l'adresse. Une page interdite au rôle n'est pas proposée.
export function backTarget(pathname: string, announced: BackStep | null, role: Role): BackStep | null {
  const step = announced ?? parentPath(pathname);
  if (typeof step === "string" && !canAccess(role, step.split(/[?#]/)[0] ?? step)) {
    return null;
  }
  return step;
}
