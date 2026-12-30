"use client";

import { useState } from "react";
import Pagination from "@/components/ui/Pagination";
import PendingList from "@/features/admin/PendingList";
import { useRepairsQuery } from "@/features/admin/api/repairsApi";
import EditDialog from "@/features/admin/products/EditDialog";
import StepBadge from "@/features/admin/ui/StepBadge";
import { formatPrice } from "@/lib/format";
import { matchesText } from "@/lib/offline/catalogKeys";
import { orderTime } from "../orders/boardColumns";
import { repairPosition, repairTone, repairsOfDay } from "./repairsView";

const PAGE = 5;

// « Liste des réparations » (30/12), comme « Liste des livraisons » : les fiches du jour, pour rouvrir celle d'un client et
// retélécharger son ticket. Avant, elle demandait une caisse ouverte et ne montrait que les fiches rendues.
export default function RepairsListDialog({
  open,
  onClose,
  showMoney,
  onOpenRepair,
}: {
  open: boolean;
  onClose: () => void;
  showMoney: boolean;
  onOpenRepair: (id: number) => void;
}) {
  const [text, setText] = useState("");
  const [page, setPage] = useState(1);
  const polling = { skip: !open, pollingInterval: 60_000 };
  const current = useRepairsQuery({ stage: "open", q: "" }, polling);
  const returned = useRepairsQuery({ stage: "today", q: "" }, polling);
  const known = current.data && returned.data;
  const repairs = repairsOfDay(current.data ?? [], returned.data ?? []).filter((repair) => matchesText(text, [repair.reference, repair.fullName, repair.phone]));
  const pages = Math.max(1, Math.ceil(repairs.length / PAGE));
  const shownPage = Math.min(page, pages);

  return (
    <EditDialog open={open} title="Liste des réparations" size="md" onClose={onClose}>
      <div className="space-y-3">
        <label className="block">
          <span className="sr-only">Chercher dans les réparations du jour</span>
          <input
            className="input"
            type="search"
            autoComplete="off"
            maxLength={60}
            placeholder="Chercher : nom du client ou numéro…"
            value={text}
            // Entrée ne doit rien valider.
            onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
            onChange={(event) => setText(event.target.value)}
          />
        </label>
        <PendingList scope="repair" q={text} />
        {repairs.length === 0 ? (
          <p className="text-sm text-ink-muted">{known ? "Réparations : rien aujourd'hui." : "La liste du serveur demande du réseau."}</p>
        ) : (
          <section aria-label="Réparations d'aujourd'hui" className="space-y-2">
            <h2 className="text-sm font-semibold">Réparations d&apos;aujourd&apos;hui ({repairs.length})</h2>
            <ul className="space-y-2">
              {repairs.slice((shownPage - 1) * PAGE, shownPage * PAGE).map((repair) => (
                <li key={repair.id}>
                  <button type="button" onClick={() => onOpenRepair(repair.id)} className="card block w-full space-y-1 p-3 text-left text-sm">
                    <span className="flex justify-between gap-3 font-semibold">
                      <span className="min-w-0 truncate">
                        {repair.deviceName}, {repair.fullName}
                      </span>
                      {showMoney && repair.total > 0 && !repair.underWarranty ? <span className="shrink-0 tabular-nums">{formatPrice(repair.total)}</span> : null}
                    </span>
                    <span className="flex items-center justify-between gap-3 text-xs text-ink-muted">
                      <span className="tabular-nums">
                        {orderTime(repair.createdAt, returned.fulfilledTimeStamp)} · {repair.reference}
                      </span>
                      <StepBadge {...repairPosition(repair.status, repair.underWarranty)} tone={repairTone(repair.status)} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <Pagination page={shownPage} pages={pages} onChange={setPage} />
          </section>
        )}
      </div>
    </EditDialog>
  );
}
