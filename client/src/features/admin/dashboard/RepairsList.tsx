import type { RepairRow } from "@/features/admin/api/repairsApi";
import { DashboardList, DashboardRow } from "./DashboardCard";

// Une liste de fiches de réparation, chacune menant à sa fiche : « prêtes », « à diagnostiquer », « devis en attente ».
export default function RepairsList({
  title,
  query,
  items,
  empty,
}: {
  title: string;
  query: { data?: unknown; isError: boolean; error?: unknown };
  items: RepairRow[];
  empty: string;
}) {
  return (
    <DashboardList
      title={title}
      query={query}
      items={items}
      empty={empty}
      href="/admin/reparations"
      linkLabel="L'atelier"
      render={(repair) => (
        <DashboardRow
          key={repair.id}
          href={`/admin/reparations?reparation=${repair.id}`}
          title={repair.deviceName}
          note={`${repair.fullName} · ${repair.reference}`}
        />
      )}
    />
  );
}
