import type { RepairDetail } from "@/features/admin/api/repairsApi";
import DocumentButtons from "@/features/admin/documents/DocumentButtons";
import { repairDoc } from "@/lib/documents/documents";
import { warrantyLabel } from "./repairsView";

// Le bon de dépôt (18/11, étape 2) : le papier remis au client quand il laisse son appareil. Aucun prix.
export default function RepairReceipt({ repair }: { repair: RepairDetail }) {
  const received = repair.events.find((event) => event.status === "received")?.createdAt ?? repair.createdAt;
  return <DocumentButtons docs={[{ name: "Bon de dépôt", build: (shop) => repairDoc({ ...repair, received, warranty: warrantyLabel(repair) }, shop) }]} />;
}
