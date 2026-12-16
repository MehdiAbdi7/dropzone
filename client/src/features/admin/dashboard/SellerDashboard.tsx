"use client";

import Link from "next/link";
import { useRepairsQuery } from "@/features/admin/api/repairsApi";
import { repairsWithStatus } from "./dashboardRules";
import PickupsList from "./PickupsList";
import RepairsList from "./RepairsList";

// L'accueil du vendeur (04/12) : les gestes du comptoir, qui doit passer aujourd'hui et ce qui attend son
// client à l'atelier.
const SHORTCUTS = [
  { href: "/admin/vente", label: "Vente", hint: "Encaisser au comptoir" },
  { href: "/admin/vente?mode=exchange", label: "Échange", hint: "Reprendre un produit" },
  { href: "/admin/vente", label: "Commande par téléphone", hint: "Un client appelle" },
];

export default function SellerDashboard() {
  const repairs = useRepairsQuery({ stage: "ongoing", q: "" }, { pollingInterval: 60_000 });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl sm:text-3xl">Tableau de bord</h1>

      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {SHORTCUTS.map((shortcut) => (
          <li key={shortcut.label}>
            <Link href={shortcut.href} className="card block h-full p-4 hover:text-blue-ink">
              <span className="block font-display text-lg font-bold">{shortcut.label}</span>
              <span className="block text-sm text-ink-muted">{shortcut.hint}</span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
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
