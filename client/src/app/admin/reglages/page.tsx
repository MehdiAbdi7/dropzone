"use client";

import { DialogFooter } from "@/components/ui/DialogFooter";
import { CalendarIcon, ClockIcon, DocumentIcon, LockIcon, TrashIcon } from "@/components/ui/icons";
import { useId, useState, type FormEvent } from "react";
import {
  useReservationSettingsQuery,
  useSaveReservationSettingsMutation,
  useSaveStoreHoursMutation,
  type ReservationSettings,
  useRemoveDayHoursMutation,
  useSaveDayHoursMutation,
} from "@/features/admin/api/storeApi";
import { useAdminRole } from "@/features/admin/AdminRoleContext";
import { useCostPinStatusQuery } from "@/features/admin/costs/costPinApi";
import CostPinSettings from "@/features/admin/costs/CostPinSettings";
import EditDialog from "@/features/admin/products/EditDialog";
import InvoiceSettingsSection from "@/features/admin/invoice/InvoiceSettingsForm";
import { hoursSummary, reservationActive, reservationSummary } from "@/features/admin/settingsSummary";
import SettingTile from "@/features/admin/ui/SettingTile";
import { useStoreHoursQuery } from "@/features/orders/ordersApi";
import { algiersDate, type StoreHours } from "@/lib/algiersTime";
import { errorMessage } from "@/lib/errors";

// Les réglages du magasin (14/11) : les horaires (ils décident des créneaux de retrait proposés aux clients, toutes les
// 30 minutes, de l'ouverture à la fermeture), la réservation, le code des prix d'achat et la facture.

// La semaine du magasin commence le samedi. Les numéros sont ceux de Date.getUTCDay().
const DAYS: [number, string][] = [
  [6, "Samedi"],
  [0, "Dimanche"],
  [1, "Lundi"],
  [2, "Mardi"],
  [3, "Mercredi"],
  [4, "Jeudi"],
  [5, "Vendredi"],
];

export default function SettingsPage() {
  const { data, isError } = useStoreHoursQuery();
  // Chaque réglage est derrière un bouton, dans sa fenêtre (refonte du 18/11).
  const [open, setOpen] = useState<"hours" | "invoice" | "reservation" | "costPin" | null>(null);
  // L'avance et les numéros de paiement : l'admin seul (l'API refuse les autres rôles).
  const isAdmin = useAdminRole() === "admin";
  const reservation = useReservationSettingsQuery(undefined, { skip: !isAdmin });
  const costPin = useCostPinStatusQuery(undefined, { skip: !isAdmin });
  const close = () => setOpen(null);
  return (
    <div className="space-y-4">
      {isError ? (
        <p role="alert" className="field-error">
          Les réglages ne répondent pas.
        </p>
      ) : null}
      {/* Chaque tuile dit la valeur actuelle (23/12) : on la lit sans ouvrir la fenêtre. */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <SettingTile
          icon={ClockIcon}
          title="Horaires du magasin"
          text="Ils décident des créneaux de réservation."
          value={data ? hoursSummary(data, algiersDate(new Date())) : undefined}
          disabled={!data}
          onClick={() => setOpen("hours")}
        />
        {isAdmin ? (
          <SettingTile
            icon={CalendarIcon}
            tone={reservation.data && !reservationActive(reservation.data) ? "amber" : "blue"}
            title="Réservation au magasin"
            text="L'avance demandée au client et les numéros où il la verse."
            value={reservation.data ? reservationSummary(reservation.data) : undefined}
            disabled={!reservation.data}
            onClick={() => setOpen("reservation")}
          />
        ) : null}
        {/* Le code à 4 chiffres des prix d'achat (27/11) : l'admin seul le règle et le donne à ses employés. */}
        {isAdmin ? (
          <SettingTile
            icon={LockIcon}
            tone={costPin.data?.configured === false ? "amber" : "blue"}
            title="Code des prix d'achat"
            text="Cache les prix d'achat et le bénéfice à l'écran."
            value={costPin.data ? (costPin.data.configured ? "Code actif" : "Aucun code, tout est visible") : undefined}
            onClick={() => setOpen("costPin")}
          />
        ) : null}
        <SettingTile icon={DocumentIcon} title="Facture" text="Ce qui s'imprime : raison sociale, RC, NIF, adresse et garantie." onClick={() => setOpen("invoice")} />
      </div>
      {/* Monté une fois les horaires lus : il part des valeurs enregistrées, puis garde les
          siennes (après un enregistrement, ce sont les mêmes que celles de l'API). */}
      <EditDialog open={open === "hours"} title="Horaires du magasin" size="sm" onClose={close}>
        {data ? <HoursSettings hours={data} /> : null}
      </EditDialog>
      {isAdmin ? (
        <EditDialog open={open === "reservation"} title="Réservation au magasin" size="sm" onClose={close}>
          {reservation.data ? <ReservationForm initial={reservation.data} onDone={close} /> : null}
        </EditDialog>
      ) : null}
      {isAdmin ? (
        <EditDialog open={open === "costPin"} title="Code des prix d'achat" size="sm" onClose={close}>
          <CostPinSettings />
        </EditDialog>
      ) : null}
      {/* Ce qui s'imprime sur la facture (lot 6). */}
      <EditDialog open={open === "invoice"} title="Facture" onClose={close}>
        <InvoiceSettingsSection />
      </EditDialog>
    </div>
  );
}

// Deux réglages dans la même fenêtre : la semaine habituelle, ou un jour qui ne la suit pas. Un à la fois, pour qu'un
// seul bouton d'enregistrement soit à l'écran.
function HoursSettings({ hours }: { hours: StoreHours }) {
  const [tab, setTab] = useState<"week" | "day">("week");
  return (
    <div className="space-y-4">
      <div role="group" aria-label="Horaires à régler" className="segmented">
        <button type="button" aria-pressed={tab === "week"} onClick={() => setTab("week")}>
          La semaine
        </button>
        <button type="button" aria-pressed={tab === "day"} onClick={() => setTab("day")}>
          Un jour précis
        </button>
      </div>
      {tab === "week" ? <HoursForm initial={hours} /> : <DayHoursForm usual={hours} />}
    </div>
  );
}

// Un jour qui ne suit pas les horaires habituels (09/12) : 16h à 22h aujourd'hui, par exemple.
function DayHoursForm({ usual }: { usual: StoreHours }) {
  const today = algiersDate(new Date());
  const [date, setDate] = useState(today);
  const [openingTime, setOpeningTime] = useState(usual.openingTime);
  const [closingTime, setClosingTime] = useState(usual.closingTime);
  const [save, { isLoading, error, isSuccess }] = useSaveDayHoursMutation();
  const [remove, removal] = useRemoveDayHoursMutation();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save({ date, openingTime, closingTime });
  };
  const failure = error ?? removal.error;
  const formId = useId();

  return (
    <form id={formId} onSubmit={submit} className="space-y-4" aria-label="Horaires d'un jour précis">
      <p className="text-sm text-ink-muted">
        Pour aujourd&apos;hui ou un autre jour. Les créneaux de réservation et la fermeture de la caisse les suivent.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="space-y-1 text-sm font-semibold">
          <span className="block">Jour</span>
          <input type="date" className="input" min={today} value={date} required onChange={(event) => setDate(event.target.value)} />
        </label>
        {(
          [
            ["Ouverture", openingTime, setOpeningTime],
            ["Fermeture", closingTime, setClosingTime],
          ] as const
        ).map(([label, value, setValue]) => (
          <label key={label} className="space-y-1 text-sm font-semibold">
            <span className="block">{label} ce jour</span>
            <input type="time" className="input" value={value} required onChange={(event) => setValue(event.target.value)} />
          </label>
        ))}
      </div>
      <DialogFooter>
        {failure ? (
          <p role="alert" className="field-error w-full">
            {errorMessage(failure)}
          </p>
        ) : null}
        {isSuccess ? (
          <p role="status" className="w-full text-sm font-semibold">
            Horaires du jour enregistrés.
          </p>
        ) : null}
        <button type="submit" form={formId} className="btn btn-primary" disabled={isLoading || !date}>
          Enregistrer ce jour
        </button>
      </DialogFooter>
      {usual.days?.length ? (
        <ul className="divide-y divide-line text-sm">
          {usual.days.map((day) => (
            <li key={day.date} className="flex items-center justify-between gap-3 py-2">
              <span className="tabular-nums">
                {day.date.split("-").reverse().join("/")} : {day.openingTime.replace(":", "h")} à {day.closingTime.replace(":", "h")}
              </span>
              <button
                type="button"
                className="row-icon row-icon-danger"
                aria-label={`Retirer les horaires du ${day.date.split("-").reverse().join("/")}`}
                title="Retirer"
                disabled={removal.isLoading}
                onClick={() => remove(day.date)}
              >
                <TrashIcon size={18} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </form>
  );
}

// Chaque jour a ses heures (11/12). Une journée fermée garde les siennes à l'écran, pour la rouvrir sans les retaper.
function HoursForm({ initial }: { initial: StoreHours }) {
  const [rows, setRows] = useState(() =>
    DAYS.map(([day, label]) => {
      const { openingTime, closingTime } = initial.week?.[day] ?? initial;
      return { day, label, open: !initial.closedDays.includes(day), openingTime, closingTime };
    }),
  );
  const [save, { isLoading, error, isSuccess }] = useSaveStoreHoursMutation();
  const set = (day: number, patch: Partial<(typeof rows)[number]>) =>
    setRows((current) => current.map((row) => (row.day === day ? { ...row, ...patch } : row)));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const week = Object.fromEntries(rows.filter((row) => row.open).map(({ day, openingTime, closingTime }) => [String(day), { openingTime, closingTime }]));
    save({
      openingTime: initial.openingTime,
      closingTime: initial.closingTime,
      closedDays: rows.filter((row) => !row.open).map((row) => row.day),
      week,
    });
  };

  const formId = useId();

  return (
    <form id={formId} onSubmit={submit} className="space-y-3" aria-label="Horaires de la semaine">
      <p className="text-sm text-ink-muted">
        Chaque jour a ses heures. Décochez un jour fermé. Les clients réservent un créneau toutes les 30 minutes, à partir de
        l&apos;ouverture.
      </p>
      <ul className="divide-y divide-line">
        {rows.map((row) => (
          <li key={row.day} className="flex flex-wrap items-center gap-2 py-2">
            <label className="flex w-24 items-center gap-2 text-sm font-semibold">
              <input type="checkbox" className="size-5 accent-[var(--blue)]" checked={row.open} onChange={(event) => set(row.day, { open: event.target.checked })} />
              {row.label}
            </label>
            {row.open ? (
              (["openingTime", "closingTime"] as const).map((field) => (
                <input
                  key={field}
                  type="time"
                  className="input min-w-0 flex-1 !px-2"
                  required
                  aria-label={`${field === "openingTime" ? "Ouverture" : "Fermeture"} le ${row.label.toLowerCase()}`}
                  value={row[field]}
                  onChange={(event) => set(row.day, { [field]: event.target.value })}
                />
              ))
            ) : (
              <span className="text-sm text-ink-muted">Fermé</span>
            )}
          </li>
        ))}
      </ul>
      <DialogFooter>
        {error ? (
          <p role="alert" className="field-error w-full">
            {errorMessage(error)}
          </p>
        ) : null}
        {isSuccess ? (
          <p role="status" className="w-full text-sm font-semibold">
            Horaires enregistrés.
          </p>
        ) : null}
        <button type="submit" form={formId} className="btn btn-primary" disabled={isLoading}>
          Enregistrer la semaine
        </button>
      </DialogFooter>
    </form>
  );
}

// L'avance et les numéros de paiement d'une réservation (20/12). Avance à 0 ou aucun numéro : la réservation au
// magasin est coupée. Les numéros ne sont jamais publics : le client les reçoit dans le suivi de sa commande quand le
// magasin clique « Envoyer les numéros ».
function ReservationForm({ initial, onDone }: { initial: ReservationSettings; onDone: () => void }) {
  const [advance, setAdvance] = useState(initial.advance > 0 ? String(initial.advance) : "");
  const [number, setNumber] = useState(initial.baridiNumber);
  const [ccp, setCcp] = useState(initial.ccpNumber);
  const [save, { isLoading, error }] = useSaveReservationSettingsMutation();
  const amount = advance.trim() === "" ? 0 : Number(advance);
  const active = reservationActive({ advance: amount, baridiNumber: number, ccpNumber: ccp });

  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      await save({ advance: amount, baridiNumber: number.trim(), ccpNumber: ccp.trim() }).unwrap();
      onDone();
    } catch {
      // L'erreur RTK Query est affichée sous le formulaire ; rien n'est fermé.
    }
  }

  const formId = useId();

  return (
    <form id={formId} onSubmit={submit} className="space-y-4" noValidate>
      <p className="text-sm text-ink-muted">
        Toute réservation au magasin demande cette avance. Après votre appel, le client la verse par BaridiMob ou par CCP et envoie
        son reçu depuis le suivi. L&apos;avance est déduite du prix à son passage.
      </p>
      <label className="block text-sm font-semibold">
        <span className="label">Avance demandée (DA)</span>
        <input className="input" inputMode="numeric" value={advance} onChange={(event) => setAdvance(event.target.value.replace(/\D/g, ""))} />
      </label>
      <label className="block text-sm font-semibold">
        <span className="label">Numéro BaridiMob (RIP)</span>
        <input className="input font-mono" value={number} maxLength={40} onChange={(event) => setNumber(event.target.value)} />
      </label>
      <label className="block text-sm font-semibold">
        <span className="label">Numéro CCP et clé</span>
        <input className="input font-mono" value={ccp} maxLength={40} onChange={(event) => setCcp(event.target.value)} />
      </label>
      <p className="text-sm font-semibold" aria-live="polite">
        {active ? "La réservation est proposée aux clients." : "La réservation n'est pas proposée : il faut une avance et au moins un numéro."}
      </p>
      <DialogFooter>
        {error ? (
          <p role="alert" className="field-error w-full">
            {errorMessage(error)}
          </p>
        ) : null}
        <button type="submit" form={formId} className="btn btn-primary" disabled={isLoading}>
          Enregistrer
        </button>
      </DialogFooter>
    </form>
  );
}
