"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import PendingBadge from "./alerts/PendingBadge";
import { useTradeInsQuery } from "./api/exchangeApi";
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
  const section = sectionFor(path, role);
  const tabs = section ? visibleTabs(section, role) : [];
  // Les reprises pas encore mises en vente (ni démontées) : interrogées seulement quand leur onglet est à l'écran.
  const { data: tradeIns } = useTradeInsQuery("pending", { skip: !tabs.some((tab) => tab.href === "/admin/reprises"), pollingInterval: 60_000 });
  const reprises = tradeIns?.length ?? 0;
  if (!section?.tabs) return null;
  const current = activeTab(section, path, params);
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
            {tab.href === "/admin/reprises" ? <PendingBadge count={reprises} label={`${reprises} reprise${reprises > 1 ? "s" : ""} à traiter`} /> : null}
          </Link>
        ))}
      </div>
    </nav>
  );
}
