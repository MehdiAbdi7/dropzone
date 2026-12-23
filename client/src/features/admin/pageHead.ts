import type { ComponentType } from "react";
import { BellIcon, SettingsIcon, StoreIcon, UserIcon } from "@/components/ui/icons";
import type { Role } from "@/types/api";
import { sectionFor } from "./navConfig";

// L'en-tête de chaque page (23/12) : son icône, son nom et une phrase qui dit à quoi elle sert, pour que quelqu'un qui
// n'a jamais ouvert le back-office comprenne où il est. Un seul fichier les décrit : la barre du haut (ordinateur) et le
// haut de la page (téléphone, tablette) lisent la même chose, aucune page n'écrit son titre à sa façon.
type Icon = ComponentType<{ size?: number; className?: string }>;
export type PageHead = { title: string; hint: string; icon: Icon };

// Les pages qui ne sont pas des sections du menu.
const OTHER_PAGES: { prefix: string; title: string; icon: Icon }[] = [
  { prefix: "/admin/reglages", title: "Réglages", icon: SettingsIcon },
  { prefix: "/admin/compte", title: "Mon compte", icon: UserIcon },
  { prefix: "/admin/notifications", title: "Notifications", icon: BellIcon },
];

const HINTS: [prefix: string, hint: string][] = [
  ["/admin/vente", "Vendre, livrer, réserver ou échanger avec un client"],
  ["/admin/echange", "Vendre, livrer, réserver ou échanger avec un client"],
  ["/admin/livraisons", "Appeler, expédier, puis encaisser chaque colis"],
  ["/admin/commandes", "Les produits gardés pour un client qui passe au magasin"],
  ["/admin/magasin", "Rouvrir un ticket ou remettre une réservation"],
  ["/admin/produits", "Les prix et les quantités de tout le magasin"],
  ["/admin/catalogue", "Les prix et les quantités de tout le magasin"],
  ["/admin/vitrine", "Les photos et les textes que voient les clients"],
  ["/admin/reprises", "Les appareils repris aux clients, à remettre en vente"],
  ["/admin/reparations", "Les appareils confiés à l'atelier, du dépôt au retour"],
  ["/admin/pieces", "Les écrans, batteries et pièces de l'atelier"],
  ["/admin/statistiques", "Ce qui est vendu, encaissé et gagné"],
  ["/admin/clients", "Les personnes inscrites sur la boutique"],
  ["/admin/accueil", "Les photos de l'accueil du site"],
  ["/admin/listes", "Les choix proposés dans les fiches produit"],
  ["/admin/comptes", "Qui peut se connecter, et ce qu'il peut faire"],
  ["/admin/reglages", "Horaires, réservation, facture et code des prix"],
  ["/admin/compte", "Votre nom, votre email et votre mot de passe"],
  ["/admin/notifications", "Les commandes et réservations qui viennent d'arriver"],
];

// `/admin/compte` ne doit pas prendre `/admin/comptes` : on compare l'adresse entière ou son début suivi d'un « / ».
const under = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

export function pageHead(path: string, role: Role): PageHead {
  const other = OTHER_PAGES.find((page) => under(path, page.prefix));
  const section = other ? undefined : sectionFor(path, role);
  return {
    title: other?.title ?? section?.label ?? "Back-office",
    icon: other?.icon ?? section?.icon ?? StoreIcon,
    hint: HINTS.find(([prefix]) => under(path, prefix))?.[1] ?? "",
  };
}

// Une page « d'entrée » (celle d'un lien du menu ou d'un onglet) a son titre dans l'en-tête. Les pages plus profondes
// (la fiche d'un produit, une commande) écrivent leur propre titre : l'en-tête ne met alors pas de second <h1>.
export function isEntryPage(path: string, role: Role): boolean {
  if (OTHER_PAGES.some((page) => page.prefix === path)) return true;
  const section = sectionFor(path, role);
  if (!section) return false;
  return [section.href, ...(section.tabs ?? []).map((tab) => tab.href)].some((href) => href.split("?")[0] === path) || path === "/admin/echange";
}
