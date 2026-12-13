"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import PendingBadge from "./alerts/PendingBadge";
import { usePendingDeliveries, useReservedPickups } from "./alerts/usePendingDeliveries";
import { useAdminRole } from "./AdminRoleContext";
import { activeTab, sectionFor, visibleTabs } from "./navConfig";

// Les sous-onglets de la section affichée (Commandes : Livraisons, Retraits, Magasin…), en haut de
// la page. Une section sans onglets (Historique, Clients) n'en montre pas. Le détail d'une commande
// n'allume aucun onglet mais garde la rangée pour revenir à la liste.
export default function AdminSubNav() {
  const path = usePathname();
  const params = useSearchParams();
  const { count: pending } = usePendingDeliveries();
  const reservations = useReservedPickups().todo.length;
  const role = useAdminRole();
  const section = sectionFor(path);
  if (!section?.tabs) return null;
  const current = activeTab(section, path, params);
  const tabs = visibleTabs(section, role);
  // Un seul onglet permis (le vendeur dans l'Atelier) : une rangée d'un bouton ne sert à rien.
  if (tabs.length < 2) return null;

  return (
    // Le même sélecteur que le Comptoir : une seule rangée, qui défile de côté quand elle ne tient pas.
    <nav data-restart aria-label={section.label} className="mb-6 flex items-center gap-3 border-b border-line pb-3">
      <span className="hidden shrink-0 whitespace-nowrap admin-title font-display text-sm font-bold md:inline">{section.label}</span>
      <div className="segmented min-w-0">
        {tabs.map((tab) => (
          <Link
            prefetch
            key={tab.href}
            href={tab.href}
            aria-current={current?.href === tab.href ? "page" : undefined}
          >
            {tab.label}
            {tab.href === "/admin/livraisons" ? <PendingBadge count={pending} /> : null}
            {tab.href === "/admin/commandes?type=pickup" ? <PendingBadge count={reservations} /> : null}
          </Link>
        ))}
      </div>
    </nav>
  );
}
