import type { Metadata } from "next";
import NeonStage from "@/features/home/NeonStage";
import TrackChoice from "@/features/orders/TrackChoice";

export const metadata: Metadata = { title: "Suivre une commande ou une réparation" };

export default async function TrackPage({ searchParams }: PageProps<"/suivi">) {
  const { numero, type } = await searchParams;
  return (
    <NeonStage
      title="Suivre une commande ou une réparation"
      intro="Choisissez ce que vous suivez, puis entrez le numéro reçu et le téléphone donné au magasin."
    >
      <TrackChoice initialKind={type === "reparation" ? "repair" : "order"} initialNumber={typeof numero === "string" ? numero : undefined} />
    </NeonStage>
  );
}
