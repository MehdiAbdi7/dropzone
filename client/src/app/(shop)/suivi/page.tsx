import type { Metadata } from "next";
import TrackChoice from "@/features/orders/TrackChoice";

export const metadata: Metadata = { title: "Suivre une commande ou une réparation" };

export default async function TrackPage({ searchParams }: PageProps<"/suivi">) {
  const { numero, type } = await searchParams;
  return <TrackChoice initialKind={type === "reparation" ? "repair" : "order"} initialNumber={typeof numero === "string" ? numero : undefined} />;
}
