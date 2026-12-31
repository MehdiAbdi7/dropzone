"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ComponentType } from "react";
import { CloseIcon, DotsIcon } from "@/components/ui/icons";
import NotchNav, { type NotchEntry } from "@/components/layout/NotchNav";
import PendingBadge from "./alerts/PendingBadge";
import { usePendingDeliveries, useReservedPickups } from "./alerts/usePendingDeliveries";
import { useAdminHref } from "./useAdminHref";
import { useAdminRole } from "./AdminRoleContext";
import { bottomBarFor, navGroups, sectionFor } from "./navConfig";

// La section de la page affichée : la barre latérale et la barre du bas l'allument.
function useActiveKey() {
  return sectionFor(usePathname(), useAdminRole())?.key;
}

// Le dedans d'un lien de la barre latérale : l'icône, et le nom à côté.
export function NavEntry({ icon: Icon, label }: { icon: ComponentType<{ size?: number }>; label: string }) {
  return (
    <>
      <span className="admin-nav-icon" aria-hidden="true">
        <Icon size={18} />
      </span>
      <span className="truncate">{label}</span>
    </>
  );
}

// Les sections de la barre latérale (AdminSidebar, ordinateur) : le travail de tous les jours. Leurs
// sous-onglets sont en haut de la page (AdminPageHead). La Personnalisation, les Comptes, les Réglages et la déconnexion
// sont dans le menu de la personne connectée (AdminTopbar).
export default function AdminNav() {
  const activeKey = useActiveKey();
  const hrefFor = useAdminHref(activeKey);
  const role = useAdminRole();
  // Livraisons à confirmer + réservations qui attendent le magasin : une seule pastille sur Commandes.
  const pending = usePendingDeliveries().count + useReservedPickups().todo.length;

  return (
    <nav aria-label="Back-office" className="px-2.5 pb-3">
      {navGroups(role).map((group) => (
        <div key={group.title} role="group" aria-label={group.title} className="admin-nav-group">
          <p className="admin-nav-title" aria-hidden="true">
            {group.title}
          </p>
          <ul className="flex flex-col gap-0.5">
            {group.sections.map(({ key, href, label, icon }) => (
              <li key={key}>
                <Link prefetch href={hrefFor({ key, href })} aria-current={activeKey === key ? "page" : undefined} className="admin-nav-link">
                  <NavEntry icon={icon} label={label} />
                  {key === "commandes" ? <PendingBadge count={pending} className="admin-nav-badge" /> : null}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

// La barre du bas, sur téléphone et tablette (sous lg), comme une application (même affichage que celle du site). Elle
// dépend du rôle (bottomBarFor, navConfig.ts) : quatre entrées avec le geste principal au milieu, puis « Plus » pour les
// autres sections. La Caisse, la Personnalisation et les Réglages sont dans la barre du haut.
export function AdminBottomNav() {
  const activeKey = useActiveKey();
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
      // seulement pour ceux qui ont cette page). Tenue par son bord gauche : un nombre à deux chiffres s'allonge vers
      // l'extérieur, au lieu de recouvrir l'icône.
      badge: key === "commandes" ? <PendingBadge count={pending} className="absolute -top-2 left-4" /> : null,
    })),
    ...(more.length > 0 ? [{ key: "plus", label: "Plus", icon: DotsIcon, onClick: () => setMoreOpen(true), active: moreActive }] : []),
  ];

  if (entries.length === 0) return null;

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
          <p className="admin-title font-display text-lg font-extrabold">Les autres pages</p>
          <button type="button" className="icon-btn" aria-label="Fermer" onClick={() => setMoreOpen(false)}>
            <CloseIcon size={18} />
          </button>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {more.map(({ key, href, label, short, icon: SectionIcon }) => (
            <Link
              prefetch
              key={key}
              href={hrefFor({ key, href })}
              onClick={() => setMoreOpen(false)}
              aria-current={activeKey === key ? "page" : undefined}
              className="more-tile"
            >
              <span className="admin-nav-icon" aria-hidden="true">
                <SectionIcon size={22} />
              </span>
              {short ?? label}
            </Link>
          ))}
        </div>
      </div>

      {/* La barre elle-même, toujours visible en bas de l'écran : la même que celle du site (NotchNav, 01/12), avec les mêmes
          boutons dans le même ordre. Le disque bleu se place sous la page affichée (« Plus » quand elle est dans le panneau).
          z-30 : sous le fond du panneau « Plus » (z-40). */}
      <NotchNav entries={entries} ariaLabel="Back-office" className="z-30 bottom-nav--tight" labels decor prefetch />
    </>
  );
}
