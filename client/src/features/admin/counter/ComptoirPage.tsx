"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ListIcon } from "@/components/ui/icons";
import ExchangeDone from "@/features/admin/exchange/ExchangeDone";
import EditDialog from "@/features/admin/products/EditDialog";
import { useCanEdit } from "@/features/admin/ReadOnly";
import PhoneOrderDone from "@/features/admin/sales/PhoneOrderDone";
import SaleDone from "@/features/admin/sales/SaleDone";
import SessionLists from "@/features/admin/sales/SessionLists";
import ShopPicker from "@/features/admin/sales/ShopPicker";
import { useStoredState } from "@/lib/useStoredState";
import { EMPTY_MODES, modeFrom, MODES, type Mode } from "./counter";
import ModePanel from "./ModePanel";
import type { Done } from "./useTicket";

// Le comptoir (10/12) : Vente, Livraison, Réservation et Échange sur une seule page. Sur ordinateur elle tient sur un
// écran sans défiler ; sur téléphone et tablette elle défile.
// Le mode vit dans l'adresse (`?mode=`) sans recharger la page (donc aussi sans réseau), la saisie de chaque
// mode sur le téléphone (useStoredState) : la page quittée puis reprise est telle qu'on l'a laissée.
export default function ComptoirPage() {
  const mode = modeFrom(useSearchParams().get("mode"));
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
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl sm:text-2xl">Comptoir</h1>
        <button type="button" className="btn btn-secondary btn-small gap-2 lg:hidden" onClick={() => setListOpen(true)}>
          <ListIcon />
          {current.list}
        </button>
      </div>
      <div className="flex items-center gap-2">
        {/* Les quatre puces tiennent dès 320 px : chacune a la largeur de son mot. */}
        <div role="group" aria-label="Geste du comptoir" className="flex w-full rounded-full border border-line bg-surface p-0.5 sm:w-auto">
          {MODES.map((item) => (
            <button
              key={item.mode}
              type="button"
              className={`min-h-9 flex-auto whitespace-nowrap rounded-full px-1.5 text-xs font-bold sm:px-4 sm:text-sm ${mode === item.mode ? "bg-blue text-on-brand" : "text-ink-muted"}`}
              aria-pressed={mode === item.mode}
              onClick={() => show(item.mode)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-secondary btn-small ml-auto hidden gap-2 lg:inline-flex" onClick={() => setListOpen(true)}>
          <ListIcon />
          {current.list}
        </button>
      </div>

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
  const [open, setOpen] = useState(false);
  return (
    <div className="counter">
      <h1 className="text-xl sm:text-2xl">Comptoir</h1>
      <button
        type="button"
        className="card min-h-44 font-display text-lg font-bold lg:min-h-0 lg:flex-1"
        onClick={() => setOpen(true)}
      >
        Choisir un téléphone
      </button>
      <EditDialog open={open} title="Choisir un téléphone" onClose={() => setOpen(false)}>
        <ShopPicker />
      </EditDialog>
    </div>
  );
}
