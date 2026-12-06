import Link from "next/link";
import type { RepairRow } from "@/features/admin/api/repairsApi";
import { DashboardList } from "./DashboardCard";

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
        <li key={repair.id}>
          <Link href={`/admin/reparations?reparation=${repair.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2 hover:text-blue-ink">
            <span className="font-semibold">{repair.deviceName}</span>
            <span className="text-ink-muted">
              {repair.fullName} · {repair.reference}
            </span>
          </Link>
        </li>
      )}
    />
  );
}
