"use client";

import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { CallIcon, ClipboardCheckIcon, DocumentIcon, HomeIcon, PackageIcon, WalletIcon, WrenchIcon } from "@/components/ui/icons";
import { formatDate } from "@/lib/format";
import OrderSteps from "./OrderSteps";
import { TONE_GLOW, TONE_SOLID, TONE_TEXT, type Tone } from "./orderTone";
import RepairSlipSection from "./RepairSlipSection";
import SlipDialog from "./SlipDialog";
import {
  canDecide,
  quoteRows,
  repairSlipAvailable,
  storePhones,
  trackPriceText,
  trackSkippedText,
  trackStateText,
  trackSteps,
  trackWarrantyText,
  type RepairTracking,
} from "./repairTrack";

// L'icône de chaque étape ; la clé à molette pour les autres.
const STEP_ICONS: Record<string, typeof WrenchIcon> = { Reçu: PackageIcon, "Devis à valider": DocumentIcon, Prêt: ClipboardCheckIcon, Rendu: HomeIcon };

// Ce que le client voit de sa réparation : son appareil, les étapes avec leurs dates, le devis en détail (la
// main-d'œuvre à part des pièces) auquel il répond lui-même, les numéros du magasin, puis son bon de réparation.
// Jamais un coût, une note du technicien.
export default function RepairTrackView({
  tracking,
  onDecide,
  deciding,
  decisionError,
}: {
  tracking: RepairTracking;
  onDecide: (decision: "accept" | "refuse") => void;
  deciding: boolean;
  decisionError: string | null;
}) {
  const steps = trackSteps(tracking);
  const state = trackStateText(tracking.status);
  const rows = tracking.quote ? quoteRows(tracking.quote) : null;
  const deciders = canDecide(tracking);
  // La couleur de l'état : rouge quand le client doit agir, verte quand l'appareil est prêt.
  const tone: Tone = tracking.status === "quote" || tracking.status === "to_return" ? "red" : tracking.status === "ready" || tracking.status === "returned" ? "green" : "blue";

  return (
    // Un seul bloc (27/12) : l'appareil, les étapes, le devis et le magasin, séparés par des traits.
    <div className="card neon-deco divide-y divide-line overflow-hidden">
      <header className={`flex items-center gap-3 bg-linear-to-b to-transparent p-4 sm:p-5 ${TONE_GLOW[tone]}`}>
        <span aria-hidden="true" className={`grid size-12 shrink-0 place-items-center rounded-full ${TONE_SOLID[tone]}`}>
          <WrenchIcon size={24} />
        </span>
        <div className="min-w-0 space-y-0.5">
          <h2 className="text-xl sm:text-2xl">Réparation {tracking.reference}</h2>
          <p className="font-semibold">
            {tracking.deviceName}
            {tracking.deviceColor ? ` · ${tracking.deviceColor}` : ""}
          </p>
          <p className="text-sm text-ink-muted">{trackWarrantyText(tracking)}</p>
        </div>
      </header>

      {state ? <p className={`p-4 font-semibold sm:px-5 ${TONE_TEXT[tone]}`}>{state}</p> : null}

      <div className="p-4 sm:p-5">
        <OrderSteps
          tone={tone}
          steps={steps.map((step) => ({
            label: step.label,
            icon: STEP_ICONS[step.label] ?? WrenchIcon,
            state: step.state,
            note: step.state === "skipped" ? trackSkippedText(tracking.underWarranty) : step.date ? formatDate(step.date) : null,
          }))}
        />
      </div>

      {rows ? (
        <section aria-labelledby="quote-title" className="space-y-3 p-4 sm:p-5">
          <h3 id="quote-title" className="flex items-center gap-2 text-lg">
            <span aria-hidden="true" className="text-blue-ink">
              <DocumentIcon size={20} />
            </span>
            {deciders ? "Votre devis" : "Détail de la réparation"}
          </h3>
          <ul className="divide-y divide-line">
            {rows.lines.map((line) => (
              // Une grille à deux colonnes : le prix reste à droite, même quand le nom est long.
              <li key={line.label} className="grid grid-cols-[1fr_auto] items-start gap-4 py-2">
                <div className="min-w-0">
                  <p className="font-semibold">{line.label}</p>
                  {line.detail ? <p className="text-xs text-ink-muted">{line.detail}</p> : null}
                </div>
                <p className="whitespace-nowrap text-right font-semibold tabular-nums">{line.price}</p>
              </li>
            ))}
          </ul>
          <p className="grid grid-cols-[1fr_auto] gap-4 border-t border-line pt-3 text-lg font-extrabold">
            <span>Total</span>
            <span className="whitespace-nowrap text-right tabular-nums">{rows.total}</span>
          </p>
          <p className="text-xs text-ink-muted">À payer au magasin, à la remise de l&apos;appareil.</p>

          {deciders ? (
            <div className="space-y-3 border-t border-line pt-4">
              <div className="flex flex-wrap gap-3">
                <ConfirmDialog
                  trigger={deciding ? "Envoi…" : "J'accepte le devis"}
                  triggerClassName="btn btn-primary"
                  positive
                  title="Accepter le devis ?"
                  confirmLabel="Oui, j'accepte"
                  onConfirm={() => onDecide("accept")}
                >
                  Vous acceptez de payer {rows.total} au magasin, à la remise de votre appareil. La réparation commence tout de suite et vous
                  recevez votre bon de réparation.
                </ConfirmDialog>
                <ConfirmDialog
                  trigger="Je refuse le devis"
                  triggerClassName="btn btn-secondary"
                  title="Refuser le devis ?"
                  confirmLabel="Oui, je refuse"
                  onConfirm={() => onDecide("refuse")}
                >
                  Votre appareil ne sera pas réparé : vous pourrez venir le récupérer au magasin, sans frais.
                </ConfirmDialog>
              </div>
              {decisionError ? (
                <p role="alert" className="field-error">
                  {decisionError}
                </p>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      <p className="flex items-center gap-2.5 p-4 text-lg font-bold sm:px-5">
        <span aria-hidden="true" className="shrink-0 text-green">
          <WalletIcon size={22} />
        </span>
        {trackPriceText(tracking)}
      </p>

      <section aria-labelledby="store-phones-title" className="space-y-3 p-4 sm:p-5">
        <h3 id="store-phones-title" className="text-lg">
          Une question ? Appelez le magasin
        </h3>
        <ul className="grid gap-2 sm:grid-cols-2">
          {storePhones().map((phone) => (
            <li key={phone.label}>
              <a className="flex items-center gap-3 rounded-lg bg-surface-2 px-3 py-2" href={`tel:${phone.number.replace(/\s/g, "")}`}>
                <span aria-hidden="true" className="text-green">
                  <CallIcon size={20} />
                </span>
                <span>
                  <span className="block text-xs text-ink-muted">{phone.label}</span>
                  <span className="font-bold">{phone.number}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      {repairSlipAvailable(tracking) ? (
        <div className="p-4 sm:px-5">
          <SlipDialog label="Votre bon de réparation" buttonLabel="Mon bon de réparation">
            <RepairSlipSection tracking={tracking} />
          </SlipDialog>
        </div>
      ) : null}
    </div>
  );
}
