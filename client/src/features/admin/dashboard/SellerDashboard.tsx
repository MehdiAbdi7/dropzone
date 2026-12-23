"use client";

import Link from "next/link";
import { CallIcon, CashIcon, SwapIcon } from "@/components/ui/icons";
import { useRepairsQuery } from "@/features/admin/api/repairsApi";
import { repairsWithStatus } from "./dashboardRules";
import PickupsList from "./PickupsList";
import RepairsList from "./RepairsList";

// L'accueil du vendeur (04/12) : les gestes du comptoir, qui doit passer aujourd'hui et ce qui attend son
// client à l'atelier.
const SHORTCUTS = [
  { href: "/admin/vente", icon: CashIcon, label: "Vendre", hint: "Encaisser au comptoir" },
  { href: "/admin/vente?mode=exchange", icon: SwapIcon, label: "Échanger", hint: "Reprendre un appareil" },
  { href: "/admin/vente?mode=delivery", icon: CallIcon, label: "Commande par téléphone", hint: "Un client appelle" },
];

export default function SellerDashboard() {
  const repairs = useRepairsQuery({ stage: "ongoing", q: "" }, { pollingInterval: 60_000 });

  return (
    <div className="space-y-4">
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {SHORTCUTS.map(({ href, icon: Icon, label, hint }) => (
          <li key={label}>
            <Link href={href} className="card setting-tile">
              <span className="tone-icon" data-tone="blue" aria-hidden="true">
                <Icon size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="admin-title block font-display text-base font-bold">{label}</span>
                <span className="block text-sm text-ink-muted">{hint}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <PickupsList />
        <RepairsList
          title="Réparations prêtes à rendre"
          query={repairs}
          items={repairsWithStatus(repairs.data ?? [], "ready")}
          empty="Aucun appareil prêt pour l'instant."
        />
      </div>
    </div>
  );
}
