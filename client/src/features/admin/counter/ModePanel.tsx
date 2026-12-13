"use client";

import { useState, type SetStateAction } from "react";
import { CloseIcon, EyeIcon, SwapIcon } from "@/components/ui/icons";
import { CONDITION_LABELS, PAYMENT_METHOD_LABELS } from "@/config/catalog";
import { useLazySearchVariantsQuery } from "@/features/admin/api/salesApi";
import { OpenCashButton } from "@/features/admin/cash/CashDialogContext";
import { Cost, useCosts } from "@/features/admin/costs/CostGuard";
import FillCost from "@/features/admin/sales/FillCost";
import { differenceText, tradeInsTotal } from "@/features/admin/exchange/exchange";
import EditDialog from "@/features/admin/products/EditDialog";
import PhoneOrderForm from "@/features/admin/sales/PhoneOrderForm";
import { phoneOrderProblem } from "@/features/admin/sales/phoneOrder";
import ShopPicker from "@/features/admin/sales/ShopPicker";
import {
  addedMessage,
  addToTicket,
  belowPurchasePrice,
  clientReady,
  reductionText,
  removeFromTicket,
  ticketQuantities,
  type TicketLine,
  type VariantHit,
} from "@/features/admin/sales/ticket";
import VariantDetailDialog from "@/features/admin/sales/VariantDetailDialog";
import QuantityStepper from "@/features/cart/QuantityStepper";
import { errorMessage } from "@/lib/errors";
import { formatOptions, formatPrice } from "@/lib/format";
import type { PaymentMethod } from "@/types/api";
import type { Mode, ModeState } from "./counter";
import Step from "../Step";
import ColorTag from "../ColorTag";
import PhoneTile, { ChoosePhone, Dot, TileButton, tileGrid } from "./PhoneTile";
import TradeInSlots from "./TradeInSlots";
import { useScan } from "./useScan";
import { useTicket, type Done, type Ticket } from "./useTicket";

const METHODS = Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[];
// Un nombre vide reste vide (NaN) : le ticket le refuse au lieu de l'envoyer comme 0.
const toNumber = (text: string) => (text.trim() === "" ? Number.NaN : Number(text));

const withoutColor = (options: Record<string, string>) => Object.fromEntries(Object.entries(options).filter(([key]) => key !== "Couleur"));

type Open = "picker" | "client" | "phone" | "gifts" | "limitations" | "alerts" | null;

// Un mode du comptoir : le téléphone vendu à gauche, le reste du geste à droite, le total et le bouton en bas.
// Rien ne défile : les formulaires et les choix sont dans des fenêtres. Sous 1024 px, une case à la fois (onglets).
export default function ModePanel({
  mode,
  state,
  setState,
  onDone,
}: {
  mode: Mode;
  state: ModeState;
  setState: (next: SetStateAction<ModeState>) => void;
  onDone: (done: Done) => void;
}) {
  const ticket = useTicket(mode, state, setState);
  const { isVisible } = useCosts();
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  // La ligne que « Changer » remplace : le prochain choix prend sa place.
  const [replacing, setReplacing] = useState<string | null>(null);
  const [detail, setDetail] = useState<VariantHit | null>(null);
  const { lines } = ticket;
  const exchange = mode === "exchange";

  const choose = (key: string | null) => {
    setReplacing(key);
    setOpen("picker");
  };
  const setLines = (change: (lines: TicketLine[]) => TicketLine[]) => setState((current) => ({ ...current, lines: change(current.lines) }));
  function pick(hit: VariantHit) {
    setLines((current) => {
      const kept = replacing ? current.filter((line) => line.key !== replacing) : current;
      return addToTicket(kept, hit);
    });
    // « Changer » ne remplace qu'une fois, puis la fenêtre se ferme.
    if (replacing) {
      setReplacing(null);
      close();
    }
  }

  // La douchette ajoute l'article dont la référence (l'étiquette du magasin, « SMART0893 ») ou l'IMEI / numéro de série est exactement
  // le code lu, sans rien ouvrir.
  const [searchByCode] = useLazySearchVariantsQuery();
  const [scanned, setScanned] = useState("");
  useScan(async (codes) => {
    setScanned("Recherche de l'article…");
    for (const code of codes) {
      const found = await searchByCode({ q: code, limit: 5 }, true).unwrap().catch(() => null);
      const wanted = code.toUpperCase();
      const hit = found?.hits.find((item) => [item.reference, item.serialNumber].some((own) => own?.toUpperCase() === wanted));
      if (!hit) continue;
      pick(hit);
      setScanned(addedMessage(hit.productName, ticketQuantities(addToTicket(ticket.lines, hit))[hit.reference]));
      return;
    }
    setScanned(`Code ${codes[0]} : aucun article en stock avec cette référence ou cet IMEI.`);
  });

  const below = lines.filter((line) => isVisible(`ticket:${line.key}`) && belowPurchasePrice(line.unitPrice, line.hit.purchasePrice));
  const reductions = lines.flatMap((line) => {
    const text = reductionText(line);
    return text ? [`${line.name} : ${text}`] : [];
  });
  const alerts = [...ticket.alerts, ...below.map((line) => `« ${line.name} » : sous le prix d'achat.`), ...reductions.map((text) => `Réduction, ${text}`)];

  const clientButton = (
    <Step label={mode === "sale" ? "Client et paiement" : "Client"} done={clientReady(state.form)} onClick={() => setOpen("client")}>
      {clientReady(state.form) ? [state.form.fullName, state.form.phone].filter(Boolean).join(" · ") : "Téléphone du client"}
      {mode === "sale" ? ` · ${PAYMENT_METHOD_LABELS[state.method]}` : ""}
    </Step>
  );
  const finalLabel = ticket.isLoading
    ? "Enregistrement…"
    : exchange
      ? "Valider l'échange"
      : mode === "sale"
        ? "Encaisser"
        : mode === "delivery"
          ? "Créer la livraison"
          : "Réserver";

  async function submit() {
    const done = await ticket.submit();
    if (done) onDone(done);
  }

  const compact = lines.length > 1;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <p role="status" className={scanned ? "text-sm font-semibold" : "sr-only"}>
        {scanned}
      </p>
      {/* Sur ordinateur, côte à côte sur un seul écran ; sur téléphone et tablette, l'une sous l'autre. */}
      {/* Hors échange, la colonne du client n'a que deux boutons : les articles prennent les deux tiers (13/12). */}
      <div className={`grid gap-3 lg:min-h-0 lg:flex-1 lg:grid-rows-1 ${exchange ? "lg:grid-cols-2" : "lg:grid-cols-[2fr_1fr]"}`}>
        <section aria-label={exchange ? "Ce que le magasin propose" : "Ce que le magasin donne"} className="card flex min-h-0 flex-col gap-2 p-3">
          {/* En échange, chaque côté dit toujours qui donne quoi, même vide (11/12). */}
          {exchange || lines.length > 0 ? (
            <div className="flex min-h-9 items-center justify-between gap-2">
              <h2 className="text-base">
                {exchange ? "Ce que le magasin propose" : "Articles"}
                {lines.length > 1 ? ` (${lines.length})` : ""}
              </h2>
              {/* Dans le titre, et non en grande case parmi les articles (13/12) : les photos gardent la place. */}
              {lines.length > 0 ? (
                <button type="button" className="btn btn-secondary btn-small" onClick={() => choose(null)}>
                  + Article
                </button>
              ) : null}
            </div>
          ) : null}
          {lines.length === 0 ? (
            <ChoosePhone onClick={() => choose(null)} />
          ) : (
            <>
              <div className={tileGrid(lines.length)}>
                {lines.map((line) => (
                  <PhoneTile
                    key={line.key}
                    label={line.name}
                    image={line.hit.image}
                    name={line.name}
                    subtitle={
                      <>
                        <ColorTag color={line.options.Couleur} />
                        <span>{[CONDITION_LABELS[line.condition], formatOptions(withoutColor(line.options))].filter(Boolean).join(" · ")}</span>
                      </>
                    }
                    actions={
                      <>
                        <TileButton label="Détails" icon={<EyeIcon />} compact={compact} onClick={() => setDetail(line.hit)} />
                        <TileButton label="Changer" icon={<SwapIcon />} compact={compact} onClick={() => choose(line.key)} />
                        <TileButton
                          label="Retirer"
                          icon={<CloseIcon />}
                          compact={compact}
                          onClick={() => setLines((current) => current.filter((candidate) => candidate.key !== line.key))}
                        />
                      </>
                    }
                  >
                    <div className="flex w-full flex-wrap items-center justify-center gap-2">
                      {line.maxQuantity > 1 ? (
                        <QuantityStepper
                          value={line.quantity}
                          max={line.maxQuantity}
                          label={`Quantité de ${line.name}`}
                          onChange={(quantity) => ticket.patchLine(line.key, { quantity })}
                        />
                      ) : null}
                      <input
                        className="input w-full min-w-0 max-w-36 text-center font-display font-bold tabular-nums short:!min-h-9 short:!py-1"
                        inputMode="numeric"
                        aria-label={`Prix accordé de ${line.name} (DA)`}
                        value={Number.isNaN(line.unitPrice) ? "" : line.unitPrice}
                        onChange={(event) => ticket.patchLine(line.key, { unitPrice: toNumber(event.target.value.replace(/\D/g, "")) })}
                      />
                    </div>
                    {compact ? null : (
                      <p className="text-xs text-ink-muted">
                        Catalogue : {formatPrice(line.listPrice)}
                        {/* La limite de la négociation : ce que l'appareil a coûté au magasin, derrière le code. */}
                        {line.hit.purchasePrice === null ? null : (
                          <>
                            {" · "}Achat : <Cost id={`ticket:${line.key}`}>{formatPrice(line.hit.purchasePrice)}</Cost>
                            {line.hit.purchasePrice === undefined && isVisible(`ticket:${line.key}`) ? (
                              <FillCost reference={line.hit.reference} onCost={(purchasePrice) => ticket.patchLine(line.key, { hit: { ...line.hit, purchasePrice } })} />
                            ) : null}
                          </>
                        )}
                      </p>
                    )}
                  </PhoneTile>
                ))}
              </div>
            </>
          )}
        </section>

        <section
          aria-label={exchange ? "Ce que le client rend" : "Le client"}
          className="card flex min-h-0 flex-col gap-2 p-3"
        >
          {exchange ? (
            <TradeInSlots drafts={state.tradeIns} onChange={(tradeIns) => setState((current) => ({ ...current, tradeIns }))} />
          ) : (
            <>
              {clientButton}
              {mode === "sale" ? null : (
                <Step
                  label={mode === "delivery" ? "Adresse de livraison" : "Jour et avance"}
                  done={phoneOrderProblem(state.phone) === null}
                  onClick={() => setOpen("phone")}
                >
                  {phoneOrderProblem(state.phone) ??
                    (mode === "delivery" ? `${state.phone.commune}, ${state.phone.wilaya}` : "Rempli")}
                </Step>
              )}
            </>
          )}
        </section>
      </div>

      {/* Sur téléphone, le total et le bouton restent à l'écran, au-dessus de la barre du bas. */}
      <div className="card shrink-0 space-y-1.5 p-3 max-lg:sticky max-lg:bottom-[calc(5.5rem+env(safe-area-inset-bottom))] max-lg:z-10">
        {ticket.gifts.length > 0 || ticket.limitations.length > 0 || alerts.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {ticket.gifts.length > 0 ? (
              <button type="button" className="chip" onClick={() => setOpen("gifts")}>
                Cadeau offert
              </button>
            ) : null}
            {ticket.limitations.length > 0 ? (
              <button type="button" className="chip" onClick={() => setOpen("limitations")}>
                <Dot done={ticket.accepted} />
                Limitations à accepter
              </button>
            ) : null}
            {alerts.length > 0 ? (
              <button type="button" className="chip" role="status" onClick={() => setOpen("alerts")}>
                <Dot done={ticket.alerts.length === 0 && below.length === 0} />À voir ({alerts.length})
              </button>
            ) : null}
          </div>
        ) : null}
        {ticket.error ? (
          <p role="alert" className="field-error">
            {errorMessage(ticket.error)}
            {errorMessage(ticket.error).includes("journée de caisse") ? (
              <>
                {" "}
                <OpenCashButton className="underline">Ouvrir la caisse</OpenCashButton>
              </>
            ) : null}
          </p>
        ) : ticket.problem && lines.length > 0 ? (
          <p id="counter-problem" className="text-xs text-ink-muted max-lg:sr-only lg:line-clamp-2">
            {ticket.problem}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <Total mode={mode} state={state} ticket={ticket} />
          {exchange ? (
            <button type="button" className="btn btn-secondary min-w-0 flex-1 basis-32 gap-1.5 whitespace-nowrap !px-2 !text-xs sm:!text-sm" onClick={() => setOpen("client")}>
              <Dot done={clientReady(state.form)} />
              Client et paiement
              <span className="sr-only">{clientReady(state.form) ? " (rempli)" : " (à remplir)"}</span>
            </button>
          ) : null}
          <button
            type="button"
            className="btn btn-primary ml-auto flex-1 basis-32 !px-2 lg:max-w-xs"
            disabled={ticket.isLoading || ticket.problem !== null}
            aria-describedby="counter-problem"
            onClick={submit}
          >
            {finalLabel}
          </button>
        </div>
      </div>

      {/* Le parcours de la boutique, gardé tel quel. */}
      <EditDialog
        open={open === "picker"}
        title={exchange ? "Produit proposé par le magasin" : "Choisir un produit"}
        onClose={() => {
          setReplacing(null);
          close();
        }}
      >
        <ShopPicker onPick={pick} onRemove={(hit) => setLines((current) => removeFromTicket(current, hit.reference))} quantities={ticketQuantities(lines)} />
      </EditDialog>
      <VariantDetailDialog hit={detail} onClose={() => setDetail(null)} />

      <EditDialog open={open === "client"} title={mode === "sale" || exchange ? "Client et paiement" : "Client"} size="sm" onClose={close}>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold">
            <span className="label">Nom du client (facultatif)</span>
            <input
              className="input"
              autoComplete="off"
              value={state.form.fullName}
              onChange={(event) => setState((current) => ({ ...current, form: { ...current.form, fullName: event.target.value } }))}
            />
          </label>
          <label className="block text-sm font-semibold">
            <span className="label">Téléphone du client</span>
            <input
              className="input"
              inputMode="tel"
              autoComplete="off"
              value={state.form.phone}
              onChange={(event) => setState((current) => ({ ...current, form: { ...current.form, phone: event.target.value } }))}
            />
          </label>
          {/* Une commande par téléphone n'encaisse rien : pas de moyen de paiement. */}
          {mode === "sale" || exchange ? (
            <label className="block text-sm font-semibold">
              <span className="label">{exchange ? "Moyen de paiement de la différence" : "Moyen de paiement"}</span>
              <select
                className="input"
                value={state.method}
                onChange={(event) => setState((current) => ({ ...current, method: event.target.value as PaymentMethod }))}
              >
                {METHODS.map((value) => (
                  <option key={value} value={value}>
                    {PAYMENT_METHOD_LABELS[value]}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <label className="block text-sm font-semibold">
            <span className="label">Remarque (facultatif)</span>
            <input className="input" value={state.note} onChange={(event) => setState((current) => ({ ...current, note: event.target.value }))} />
          </label>
        </div>
      </EditDialog>

      {mode === "delivery" || mode === "pickup" ? (
        <EditDialog open={open === "phone"} title={mode === "delivery" ? "Adresse de livraison" : "Jour et avance"} size="sm" onClose={close}>
          <PhoneOrderForm
            draft={state.phone}
            estimatedFee={ticket.estimatedFee}
            onChange={(changes) => setState((current) => ({ ...current, phone: { ...current.phone, ...changes } }))}
          />
        </EditDialog>
      ) : null}

      <EditDialog open={open === "gifts"} title="Cadeau offert" size="sm" onClose={close}>
        <p>
          Offert avec cette occasion : {ticket.gifts.map((gift) => `${gift.quantity} × ${gift.name}`).join(", ")}. Le stock du cadeau
          baisse aussi.
        </p>
      </EditDialog>
      <EditDialog open={open === "limitations"} title="Limitations des reconditionnés" size="sm" onClose={close}>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {ticket.limitations.map((item) => (
            <li key={item.reference}>
              {item.name} : {item.limitations.join(", ")}
            </li>
          ))}
        </ul>
        <label className="flex items-start gap-2 text-sm font-semibold">
          <input type="checkbox" className="mt-1 size-5" checked={ticket.accepted} onChange={(event) => ticket.accept(event.target.checked)} />
          <span>
            {mode === "delivery" || mode === "pickup"
              ? "Le client a été informé de ces limitations par téléphone et les accepte."
              : "Le client a pris connaissance de ces limitations et les accepte."}
          </span>
        </label>
      </EditDialog>
      <EditDialog open={open === "alerts"} title="À voir" size="sm" onClose={close}>
        <ul className="list-disc space-y-2 pl-5 text-sm font-semibold">
          {alerts.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
      </EditDialog>
    </div>
  );
}

// Le total que le vendeur lit au client.
function Total({ mode, state, ticket }: { mode: Mode; state: ModeState; ticket: Ticket }) {
  if (mode === "exchange") {
    const taken = tradeInsTotal(state.tradeIns);
    return (
      <p className="flex w-full min-w-0 flex-col text-sm lg:w-auto lg:flex-1" aria-live="polite">
        <span className="truncate text-xs text-ink-muted lg:text-sm">
          Donné {Number.isNaN(ticket.total) ? "—" : formatPrice(ticket.total)} · repris {Number.isNaN(taken) ? "—" : formatPrice(taken)}
        </span>
        <strong className="font-display text-base">{Number.isNaN(ticket.difference) ? "Différence —" : differenceText(ticket.difference)}</strong>
      </p>
    );
  }
  return (
    <p className="min-w-0 text-sm" aria-live="polite">
      {ticket.shipping === null ? null : <span className="block text-ink-muted">Livraison {formatPrice(ticket.shipping)} comprise</span>}
      <strong className="font-display text-xl tabular-nums">Total {Number.isNaN(ticket.toPay) ? "—" : formatPrice(ticket.toPay)}</strong>
    </p>
  );
}
