"use client";

import { useEffect, useSyncExternalStore } from "react";
import { DialogFooter } from "@/components/ui/DialogFooter";
import { CheckIcon, ClipboardCheckIcon, DownloadCloudIcon, ImageIcon, LayersIcon, PackageIcon, UsersIcon, WrenchIcon } from "@/components/ui/icons";
import EditDialog from "@/features/admin/products/EditDialog";
import { PARTS_IDLE, downloadParts, isBusy, partStates, partsFor, refreshParts, subscribeParts, type PartState } from "@/lib/offline/downloadAll";
import type { Part } from "@/lib/offline/versions";
import { useOnline } from "@/lib/useOnline";
import type { Role } from "@/types/api";
import { useAdminRole } from "./AdminRoleContext";
import { megabytes, partLabel, partLine, percentOf } from "./partLine";

const ICONS = { pages: LayersIcon, catalog: PackageIcon, orders: ClipboardCheckIcon, repairs: WrenchIcon, data: UsersIcon, photos: ImageIcon };

const isMissing = ({ at, news, status }: PartState) => at === 0 || news || status === "partial";

// « Télécharger le back-office » (30/12, demande de Mehdi) : chaque partie se télécharge d'un clic, avec sa barre et ses Mo, et
// dit quand elle a du nouveau. Le téléchargement continue si la fenêtre se ferme.
export default function DownloadWindow({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <EditDialog open={open} title="Télécharger le back-office" sub="Pour travailler sans réseau sur cet appareil" size="md" onClose={onClose}>
      {open ? <Parts /> : null}
    </EditDialog>
  );
}

function Parts() {
  const role = useAdminRole();
  const online = useOnline();
  const states = useSyncExternalStore(subscribeParts, partStates, () => PARTS_IDLE);
  useEffect(() => {
    refreshParts(role).catch((error) => console.warn("[hors ligne] état inconnu :", error));
  }, [role, online]);

  const parts = partsFor(role);
  const missing = parts.filter((part) => isMissing(states[part]));
  const never = parts.every((part) => states[part].at === 0);
  const size = parts.reduce((sum, part) => sum + states[part].size, 0);
  const busy = parts.some((part) => isBusy(states[part]));

  return (
    <>
      {online ? null : (
        <p role="status" className="text-sm font-semibold">
          Hors ligne : le téléchargement reprendra avec du réseau.
        </p>
      )}
      <ul className="space-y-1.5">
        {parts.map((part) => (
          <PartRow key={part} part={part} state={states[part]} role={role} online={online} />
        ))}
      </ul>
      <p className="text-sm text-ink-muted">{size > 0 ? `${megabytes(size)} gardés sur cet appareil. ` : ""}Laissez l’application ouverte pendant le téléchargement.</p>
      <DialogFooter>
        <button type="button" className="btn btn-primary" disabled={!online || busy || missing.length === 0} onClick={() => downloadParts(missing, role)}>
          {busy ? "Téléchargement…" : missing.length === 0 ? "Tout est à jour" : never ? "Tout télécharger" : "Télécharger ce qui manque"}
        </button>
      </DialogFooter>
    </>
  );
}

function PartRow({ part, state, role, online }: { part: Part; state: PartState; role: Role; online: boolean }) {
  const PartIcon = ICONS[part];
  const busy = isBusy(state);
  const missing = isMissing(state);
  const label = partLabel(part, role);
  const percent = percentOf(part, state);
  return (
    <li>
      <button
        type="button"
        // À jour : rien à prendre. La ligne se rouvre d'elle-même dès qu'il y a du nouveau (relu à chaque ouverture).
        disabled={busy || !missing || !online}
        onClick={() => downloadParts([part], role)}
        className="relative block w-full overflow-hidden rounded-xl border border-[var(--admin-line)] bg-surface-2 px-3 py-2.5 text-left enabled:hover:border-blue"
      >
        <span className="flex items-center gap-3">
          <PartIcon size={20} className={missing ? "shrink-0 text-blue-ink" : "shrink-0 text-ink-muted"} />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold">{label}</span>
            <span className={`block text-xs ${state.news && !busy && state.at > 0 ? "font-semibold text-blue-ink" : "text-ink-muted"}`}>{partLine(part, state)}</span>
          </span>
          {state.status === "running" ? (
            <span className="shrink-0 text-sm font-bold tabular-nums">{percent} %</span>
          ) : busy ? null : missing ? (
            <DownloadCloudIcon size={20} className="shrink-0 text-blue-ink" />
          ) : (
            <CheckIcon size={20} className="shrink-0 text-blue-ink" />
          )}
        </span>
        {/* Sur le bord bas de la carte : la fenêtre ne saute pas quand un téléchargement commence. */}
        <span
          className={`absolute inset-x-0 bottom-0 h-1.5 bg-[var(--admin-line)] ${busy ? "" : "invisible"}`}
          role="progressbar"
          aria-label={label}
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <span className="block h-full rounded-r-full bg-blue transition-[width] duration-200" style={{ width: `${percent}%` }} />
        </span>
      </button>
    </li>
  );
}
