"use client";

import Link from "next/link";
import { usePartsQuery } from "@/features/admin/api/partsApi";
import { useRepairCountsQuery, useRepairsQuery } from "@/features/admin/api/repairsApi";
import { isOutOfStock } from "@/features/admin/parts/partsView";
import { REPAIR_STATUS_LABELS } from "@/features/admin/repairs/repairsView";
import { cardFigures, DashboardCard, DashboardList } from "./DashboardCard";
import { repairsWithStatus } from "./dashboardRules";
import RepairsList from "./RepairsList";

// L'accueil du technicien (04/12) : l'atelier étape par étape, les appareils qui attendent un geste, et les pièces
// qui manquent.
const STEPS = ["received", "quote", "in_repair", "ready"] as const;

export default function TechnicianDashboard() {
  const counts = useRepairCountsQuery(undefined, { pollingInterval: 30_000 });
  const repairs = useRepairsQuery({ stage: "open", q: "" }, { pollingInterval: 30_000 });
  const parts = usePartsQuery("", { pollingInterval: 60_000 });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl sm:text-3xl">Tableau de bord</h1>

      <div className="grid gap-3 min-[360px]:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        {STEPS.map((status) => (
          <DashboardCard
            key={status}
            title={REPAIR_STATUS_LABELS[status]}
            href="/admin/reparations"
            {...cardFigures(counts, (data) => String(data[status]), () => "appareil(s)")}
          />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <RepairsList title="À diagnostiquer" query={repairs} items={repairsWithStatus(repairs.data ?? [], "received")} empty="Aucun appareil à diagnostiquer." />
        <RepairsList title="Devis en attente" query={repairs} items={repairsWithStatus(repairs.data ?? [], "quote")} empty="Aucun devis en attente." />
        <DashboardList
          title="Pièces épuisées"
          query={parts}
          items={(parts.data ?? []).filter(isOutOfStock)}
          empty="Aucune pièce épuisée."
          href="/admin/pieces"
          linkLabel="Les pièces"
          render={(part) => (
            <li key={part.id}>
              <Link href="/admin/pieces" className="block py-2 hover:text-blue-ink">
                {part.name}
              </Link>
            </li>
          )}
        />
      </div>
    </div>
  );
}
