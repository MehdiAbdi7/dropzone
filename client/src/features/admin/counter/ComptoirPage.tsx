"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ListIcon } from "@/components/ui/icons";
import { useAdminRole } from "@/features/admin/AdminRoleContext";
import ExchangeDone from "@/features/admin/exchange/ExchangeDone";
import EditDialog from "@/features/admin/products/EditDialog";
import { HeadButton, PageActions, PageTabs } from "@/features/admin/PageSlots";
import { useCanEdit } from "@/features/admin/ReadOnly";
import PhoneOrderDone from "@/features/admin/sales/PhoneOrderDone";
import SaleDone from "@/features/admin/sales/SaleDone";
import SessionLists from "@/features/admin/sales/SessionLists";
import { useStoredState } from "@/lib/useStoredState";
import CatalogueBlock from "./CatalogueBlock";
import { counterModes, EMPTY_MODES, modeFrom, MODES, type Mode } from "./counter";
import ModePanel from "./ModePanel";
import type { Done } from "./useTicket";

// Le comptoir (10/12, refait le 23/12) : Vente, Livraison, Réservation et Échange sur une seule page, avec le bloc du catalogue
// et le ticket. Sur ordinateur elle tient sur un écran, seul le ticket défile.
// Le mode vit dans l'adresse (`?mode=`) sans recharger la page (donc aussi sans réseau), la saisie de chaque
// mode sur le téléphone (useStoredState) : la page quittée puis reprise est telle qu'on l'a laissée.
export default function ComptoirPage() {
  const allowed = counterModes(useAdminRole());
  const mode = modeFrom(useSearchParams().get("mode"), allowed);
  const canEdit = useCanEdit();
  const [modes, setModes] = useStoredState("comptoir", EMPTY_MODES);
  const [done, setDone] = useState<Done | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const current = MODES.find((item) => item.mode === mode)!;

  function show(next: Mode) {
    const params = new URLSearchParams(window.location.search);
    params.set("mode", next);
    setDone(null);
    window.history.replaceState(null, "", `?${params}`);
  }

  // Validé : la saisie de CE mode repart de zéro, les autres restent.
  function finish(result: Done) {
    setModes((all) => ({ ...all, [mode]: EMPTY_MODES[mode] }));
    setDone(result);
  }
  const startAgain = () => setDone(null);

  // En consultation : chercher un appareil, son prix, son stock et sa fiche, sans formulaire ni encaissement.
  if (!canEdit) return <Consultation />;

  return (
    <div className="counter">
      {/* Les gestes et la liste sont dans l'en-tête de la page (23/12), comme les onglets et les boutons partout ailleurs. */}
      <PageTabs>
        <div role="group" aria-label="Geste du comptoir" className="segmented">
          {allowed.map((item) => (
            <button key={item.mode} type="button" aria-pressed={mode === item.mode} onClick={() => show(item.mode)}>
              {item.label}
            </button>
          ))}
        </div>
      </PageTabs>
      <PageActions>
        <HeadButton icon={ListIcon} label={current.list} onClick={() => setListOpen(true)} />
      </PageActions>

      {done ? (
        <div className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          {"sale" in done ? (
            <SaleDone sale={done.sale} onNew={startAgain} />
          ) : "order" in done ? (
            <PhoneOrderDone order={done.order} onNew={startAgain} />
          ) : (
            <ExchangeDone exchange={done.exchange} onNew={startAgain} />
          )}
        </div>
      ) : (
        <ModePanel
          key={mode}
          mode={mode}
          state={modes[mode]}
          setState={(next) => setModes((all) => ({ ...all, [mode]: typeof next === "function" ? next(all[mode]) : next }))}
          onDone={finish}
        />
      )}

      <EditDialog open={listOpen} title={current.list} size="md" onClose={() => setListOpen(false)}>
        <SessionLists key={mode} scope={current.scope} type={current.type} />
      </EditDialog>
    </div>
  );
}

function Consultation() {
  return (
    <div className="counter">
      <CatalogueBlock />
    </div>
  );
}
