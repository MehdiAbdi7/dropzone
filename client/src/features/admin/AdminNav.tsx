"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { CloseIcon, DotsIcon } from "@/components/ui/icons";
import NotchNav, { type NotchEntry } from "@/components/layout/NotchNav";
import PendingBadge from "./alerts/PendingBadge";
import { usePendingDeliveries, useReservedPickups } from "./alerts/usePendingDeliveries";
import { useAdminHref } from "./useAdminHref";
import { useAdminRole } from "./AdminRoleContext";
import { activeBottomKey, bottomBarFor, navGroups, sectionFor } from "./navConfig";

// La section de la page affichée : la barre latérale et la barre du bas l'allument.
function useActiveKey() {
  return sectionFor(usePathname())?.key;
}

// Les sections de la barre latérale (AdminSidebar, ordinateur) : le travail de tous les jours. Leurs
// sous-onglets sont en haut de la page (AdminSubNav). « Voir la boutique », la Caisse (une fenêtre), la Personnalisation,
// les Réglages, le thème et la déconnexion sont dans la barre du haut (AdminTopbar).
export default function AdminNav() {
  const activeKey = useActiveKey();
  const hrefFor = useAdminHref(activeKey);
  const role = useAdminRole();
  // Les livraisons à confirmer : la pastille rouge de « Commandes », comme sur Niwa Food.
  // Livraisons à confirmer + réservations qui attendent le magasin : une seule pastille sur Commandes.
  const pending = usePendingDeliveries().count + useReservedPickups().todo.length;

  return (
    <nav aria-label="Back-office" className="px-3 pb-3">
      {navGroups(role).map((group) => (
        <div key={group.title} role="group" aria-label={group.title}>
          <p className="admin-nav-title" aria-hidden="true">
            {group.title}
          </p>
          <ul className="flex flex-col gap-1">
            {group.sections.map(({ key, href, label, icon: SectionIcon }) => (
              <li key={key}>
                <Link href={hrefFor({ key, href })} aria-current={activeKey === key ? "page" : undefined} className="admin-nav-link">
                  <SectionIcon size={20} />
                  {label}
                  {key === "commandes" ? <PendingBadge count={pending} className="ml-auto" /> : null}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

// La barre du bas, sur téléphone et tablette (sous lg), comme une application (même affichage que celle du site). Elle dépend du rôle
// (bottomBarFor, navConfig.ts) : l'admin a Accueil, Ventes, Commandes au milieu (en relief), Catalogue, puis
// « Plus » avec Historique et Clients ; le responsable a Ventes, Commandes au milieu, Réparations ; le vendeur a
// Réparations, Ventes au milieu, Réglages. La Caisse est le bouton de la barre du haut, pour tous. Pour l'admin, la
// Personnalisation et les Réglages restent dans le menu ☰ de la barre du haut ; pour les deux autres rôles, la barre porte déjà
// ce dont ils se servent toute la journée.
export function AdminBottomNav() {
  const activeKey = activeBottomKey(usePathname());
  const hrefFor = useAdminHref(activeKey);
  const role = useAdminRole();
  // Livraisons à confirmer + réservations qui attendent le magasin : une seule pastille sur Commandes.
  const pending = usePendingDeliveries().count + useReservedPickups().todo.length;
  const [moreOpen, setMoreOpen] = useState(false);
  const { items, more } = bottomBarFor(role);
  const moreActive = more.some((section) => section.key === activeKey);
  // Les boutons de la barre, dans l'ordre d'avant : les entrées du rôle, puis « Plus » (un panneau, pas une page).
  const entries: NotchEntry[] = [
    ...items.map(({ key, href, label, icon }) => ({
      key,
      label,
      icon,
      // La dernière page vue de la section (adminMemory.ts), sauf si c'est celle qui est affichée.
      href: hrefFor({ key, href }),
      active: activeKey === key,
      // La pastille rouge : des livraisons attendent d'être confirmées par téléphone. Seulement sur Commandes (et
      // seulement pour ceux qui ont cette page).
      badge: key === "commandes" ? <PendingBadge count={pending} className="absolute -right-2 -top-2 border-2 border-surface" /> : null,
    })),
    ...(more.length > 0 ? [{ key: "plus", label: "Plus", icon: DotsIcon, onClick: () => setMoreOpen(true), active: moreActive }] : []),
  ];

  return (
    <>
      {/* Le fond du panneau : un toucher dessus le ferme. */}
      <div
        aria-hidden="true"
        onClick={() => setMoreOpen(false)}
        className={`fixed inset-0 z-40 bg-black/40 transition-opacity duration-200 lg:hidden ${
          moreOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />
      <div
        data-restart
        role="dialog"
        aria-modal="true"
        aria-label="Plus"
        inert={!moreOpen}
        className={`fixed inset-x-0 bottom-0 z-50 rounded-t-3xl border-t border-line bg-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] transition-transform duration-300 ease-out lg:hidden ${
          moreOpen ? "translate-y-0" : "translate-y-full"
        }`}
      >
        <div className="mb-3 flex items-center justify-between">
          <p className="admin-title font-display text-sm font-bold">Plus</p>
          <button type="button" className="icon-btn" aria-label="Fermer" onClick={() => setMoreOpen(false)}>
            <CloseIcon size={18} />
          </button>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {more.map(({ key, href, label, short, icon: SectionIcon }) => (
            <Link
              key={key}
              href={hrefFor({ key, href })}
              onClick={() => setMoreOpen(false)}
              aria-current={activeKey === key ? "page" : undefined}
              className={`flex flex-col items-center gap-1.5 rounded-2xl px-2 py-3 text-xs font-semibold ${
                activeKey === key ? "bg-blue text-on-brand" : "bg-surface-2 text-ink"
              }`}
            >
              <SectionIcon size={22} />
              {short ?? label}
            </Link>
          ))}
        </div>
      </div>

      {/* La barre elle-même, toujours visible en bas de l'écran : la même que celle du site (NotchNav, 01/12), avec les mêmes
          boutons dans le même ordre. Le disque bleu se place sous la page affichée (« Plus » quand elle est dans le panneau).
          z-30 : sous le fond du panneau « Plus » (z-40). */}
      <NotchNav entries={entries} ariaLabel="Back-office" className="z-30 bottom-nav--tight" labels />
    </>
  );
}
