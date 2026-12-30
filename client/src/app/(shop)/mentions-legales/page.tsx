import type { Metadata } from "next";
import { STORE_INFO } from "@/config/storeInfo";
import NeonStage from "@/features/home/NeonStage";

export const metadata: Metadata = { title: "Mentions légales" };

// Loi 18-05, article 11 : l'identité du commerce. Les valeurs viennent de storeInfo.ts.
export default function LegalPage() {
  const rows = [
    ["Commerce", STORE_INFO.name],
    ["Adresse", STORE_INFO.address],
    ["Téléphone (smartphones)", STORE_INFO.phones.smartphones],
    ["Téléphone (PC portables)", STORE_INFO.phones.laptops],
    ["Email", STORE_INFO.email],
    ["NIF", STORE_INFO.nif],
    ["Registre du commerce", STORE_INFO.commerceRegister],
  ];
  return (
    <NeonStage title="Mentions légales">
      <p className="neon-box w-full max-w-3xl rounded-lg border border-amber bg-amber-soft p-4 text-center text-sm">
        Site de démonstration non officiel. Les informations marquées « fournie par DropZone après accord » seront
        complétées par le magasin.
      </p>
      <dl className="card neon-deco w-full max-w-3xl divide-y divide-line px-2">
        {rows.map(([label, value]) => (
          <div key={label} className="grid gap-1 p-4 sm:grid-cols-[14rem_1fr]">
            <dt className="text-ink-muted">{label}</dt>
            <dd className="font-semibold wrap-anywhere">{value}</dd>
          </div>
        ))}
      </dl>
    </NeonStage>
  );
}
