import type { RepairDetail } from "@/features/admin/api/repairsApi";
import DocumentButtons from "@/features/admin/documents/DocumentButtons";
import { depositSheetDoc, depositTicketDoc } from "@/lib/documents/documents";
import { warrantyLabel } from "./repairsView";

// Au dépôt (10/12) : la page A4 signée que le magasin garde, et le ticket que le client présente au retrait. Le prix convenu y figure quand il est fixé.
export default function RepairReceipt({ repair }: { repair: RepairDetail }) {
  const received = repair.events.find((event) => event.status === "received")?.createdAt ?? repair.createdAt;
  const deposit = { ...repair, received, warranty: warrantyLabel(repair) };
  return (
    <DocumentButtons
      docs={[
        { name: "Ticket du client", build: (shop) => depositTicketDoc(deposit, shop) },
        { name: "Bon de dépôt (magasin)", build: (shop) => depositSheetDoc(deposit, shop) },
      ]}
    />
  );
}
