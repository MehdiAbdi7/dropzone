"use client";

import Link from "next/link";
import { useCashTodayQuery, type CashToday } from "@/features/admin/api/cashApi";
import { useRepairsQuery } from "@/features/admin/api/repairsApi";
import { OpenCashButton } from "@/features/admin/cash/CashDialogContext";
import { errorMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import { repairsWithStatus } from "./dashboardRules";
import PickupsList from "./PickupsList";
import RepairsList from "./RepairsList";

// L'accueil du vendeur (04/12) : la caisse, les gestes du comptoir, qui doit passer aujourd'hui et ce qui attend son
// client à l'atelier.
const SHORTCUTS = [
  { href: "/admin/vente", label: "Vente", hint: "Encaisser au comptoir" },
  { href: "/admin/vente?mode=exchange", label: "Échange", hint: "Reprendre un téléphone" },
  { href: "/admin/vente", label: "Commande par téléphone", hint: "Un client appelle" },
];

function cashSentence({ day, summary }: CashToday): string {
  if (!day) return "Pas encore ouverte : ouvrez-la avec le fond de caisse avant la première vente.";
  if (day.closedAt) return "Fermée pour aujourd'hui.";
  return `Ouverte. Attendu dans le tiroir : ${formatPrice(summary?.expectedCash ?? 0)}.`;
}

export default function SellerDashboard() {
  const cash = useCashTodayQuery(undefined, { pollingInterval: 60_000 });
  const repairs = useRepairsQuery({ stage: "ongoing", q: "" }, { pollingInterval: 60_000 });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl sm:text-3xl">Tableau de bord</h1>

      <section aria-labelledby="journee" className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h2 id="journee" className="text-lg">
            Journée de caisse
          </h2>
          <p className="text-sm text-ink-muted">{cash.data ? cashSentence(cash.data) : cash.isError ? errorMessage(cash.error) : "Chargement…"}</p>
        </div>
        <OpenCashButton className={`btn ${cash.data?.day ? "btn-secondary" : "btn-primary"}`}>
          {cash.data?.day ? "Voir la caisse" : "Ouvrir la journée"}
        </OpenCashButton>
      </section>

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
