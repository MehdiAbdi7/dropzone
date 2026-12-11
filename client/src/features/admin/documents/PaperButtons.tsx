import { BUILDERS, documentsFor, type DocKind, type Paper } from "@/lib/documents/documents";
import DocumentButtons from "./DocumentButtons";

const NAMES: Record<DocKind, string> = { ticket: "Ticket", parcel: "Fiche colis", orderForm: "Bon de commande", warranty: "Garantie (modèle)" };

// Les documents d'une commande ou d'une vente, selon où elle en est.
export default function PaperButtons({ paper }: { paper: Paper }) {
  return <DocumentButtons docs={documentsFor(paper).map((kind) => ({ name: NAMES[kind], build: (shop) => BUILDERS[kind](paper, shop) }))} />;
}
