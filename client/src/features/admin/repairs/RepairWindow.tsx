"use client";

import { useState } from "react";
import { DialogFooter } from "@/components/ui/DialogFooter";
import DocumentsWindow from "@/features/admin/documents/DocumentsWindow";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { CallIcon, EyeIcon, WrenchIcon } from "@/components/ui/icons";
import { Fact } from "@/features/admin/orders/OrderInfo";
import {
  useChangeRepairStatusMutation,
  useDeleteRepairMutation,
  useRepairQuery,
  type RepairDetail,
} from "@/features/admin/api/repairsApi";
import { errorMessage } from "@/lib/errors";
import { formatDate, formatPrice } from "@/lib/format";
import { useAdminRole } from "@/features/admin/AdminRoleContext";
import RepairEditDialog from "./RepairEditDialog";
import RepairParts from "./RepairParts";
import RepairReturnDialog from "./RepairReturnDialog";
import RepairQuote from "./RepairQuote";
import RepairReceipt from "./RepairReceipt";
import RepairReplaceDialog from "./RepairReplaceDialog";
import OfflineBadge from "@/features/admin/OfflineBadge";
import { canReplace } from "./replaceRules";
import {
  REPAIR_STATUS_LABELS,
  actionLabel,
  allowedTargets,
  answeredByClient,
  clientDecision,
  confirmText,
  initialRepairStep,
  paidText,
  quoteReady,
  repairCapabilities,
  repairSteps,
  repairTone,
  repairTotal,
  warrantyLabel,
  type RepairStatus,
  type RepairStep,
} from "./repairsView";
import Loading from "@/features/admin/ui/Loading";
import Stepper from "@/features/admin/ui/Stepper";
import Window, { WindowBody, WindowHead } from "@/components/ui/Window";

// La fenêtre d'une fiche, ouverte au clic sur une ligne de la liste (ou juste après la création), comme celle d'une commande :
// elle s'ouvre sur l'étape où en est l'appareil, chaque pastille de la frise se regarde, et les boutons n'existent que sur
// l'étape en cours. `id` vient de l'adresse (`?reparation=12`) : null = fermée.
export default function RepairWindow({ id, onClose }: { id: number | null; onClose: () => void }) {
  return (
    <Window open={id !== null} label="Fiche de réparation" onClose={onClose}>
      {id !== null ? <Body id={id} onClose={onClose} /> : null}
    </Window>
  );
}

function Body({ id, onClose }: { id: number; onClose: () => void }) {
  // La fiche se relit toute seule toutes les 15 s tant que la fenêtre est ouverte : quand le client accepte ou refuse son
  // devis depuis la page Suivi (21/11), la fenêtre se replace sur la nouvelle étape sans qu'on ait à la fermer.
  const { data: repair, isError } = useRepairQuery(id, { pollingInterval: 15_000 });

  if (isError) {
    return (
      <>
        <WindowHead title="Fiche introuvable" onClose={onClose} />
        <WindowBody>
          <p role="alert">Elle a peut-être été supprimée, ou l&apos;appareil n&apos;a pas de réseau.</p>
        </WindowBody>
      </>
    );
  }
  if (!repair)
    return (
      <>
        <WindowHead title="Réparation" onClose={onClose} />
        <WindowBody>
          <Loading />
        </WindowBody>
      </>
    );
  // `key` = l'étape : quand la fiche avance (le bouton vient de servir), la fenêtre se replace sur la nouvelle étape
  // en cours, au lieu de rester sur l'ancienne.
  return <Content key={repair.status} repair={repair} onClose={onClose} />;
}

const Row = ({ label, value }: { label: string; value: string | null }) => (
  <div>
    <dt>{label}</dt>
    <dd>{value || <span className="font-normal text-ink-muted">Non précisé</span>}</dd>
  </div>
);

// Ce que le technicien a besoin de voir à chaque étape : la panne, et le numéro du client pour l'appeler.
const RepairSheet = ({ repair }: { repair: RepairDetail }) => (
  <section className="client-sheet" aria-label="Panne et client">
    <Fact icon={<WrenchIcon size={18} />}>{repair.issue}</Fact>
    {repair.deviceState ? <Fact icon={<EyeIcon size={18} />}>{repair.deviceState}</Fact> : null}
    <a href={`tel:${repair.phone}`} className="client-call">
      <CallIcon size={20} />
      {repair.phone}
    </a>
  </section>
);

type View = "steps" | "details";

function Content({ repair, onClose }: { repair: RepairDetail; onClose: () => void }) {
  const caps = repairCapabilities(useAdminRole());
  const steps = repairSteps(repair.status, repair.underWarranty, repair.events.map((event) => event.status));
  const [selected, setSelected] = useState(() => initialRepairStep(steps));
  const [view, setView] = useState<View>("steps");
  const step = steps[selected];
  const answer = clientDecision(repair.events);

  return (
    <>
      <WindowHead
        title={
          <>
            {repair.deviceName}
            <OfflineBadge syncedAt={repair.offlineSyncedAt} soldAt={repair.createdAt} />
          </>
        }
        sub={
          <>
            {repair.reference}, {repair.fullName}, {warrantyLabel(repair).toLowerCase()}
            {caps.seesClientMoney && paidText(repair) ? <span className="block font-semibold text-ink">{paidText(repair)}</span> : null}
            {repair.replacementOrderNumber !== null ? (
              <span className="block font-semibold text-ink">
                Appareil remplacé sous garantie (commande {repair.replacementOrderReference}) : l&apos;appareil en panne est dans les Reprises.
              </span>
            ) : null}
          </>
        }
        closeLabel="Fermer la fiche"
        onClose={onClose}
      />

      <WindowBody>
        {/* La réponse du client à son devis, tant que le magasin n'a pas pris la suite : on le voit en ouvrant la fiche. */}
        {answer ? (
          <p role="status" className="tone-note" data-tone={answer.decision === "accept" ? "green" : "red"}>
            {answer.decision === "accept"
              ? `Le client a accepté le devis le ${formatDate(answer.at)} : la réparation peut commencer.`
              : `Le client a refusé le devis le ${formatDate(answer.at)} : l'appareil est à lui rendre sans réparation.`}
          </p>
        ) : null}
        <Stepper
          label="Étapes de la réparation"
          tone={repairTone(repair.status)}
          steps={steps}
          selected={view === "steps" ? selected : null}
          onSelect={(index) => {
            setSelected(index);
            setView("steps");
          }}
        />
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Vue de la fiche" className="segmented w-auto [&>button]:px-4">
            <button type="button" aria-pressed={view === "steps"} onClick={() => setView("steps")}>
              Étape
            </button>
            <button type="button" aria-pressed={view === "details"} onClick={() => setView("details")}>
              Détails
            </button>
          </div>
          <DocumentsWindow>
            <RepairReceipt repair={repair} />
          </DocumentsWindow>
        </div>

        {view === "steps" && step ? <StepPanel repair={repair} step={step} steps={steps} /> : null}
        {view === "details" ? <Details repair={repair} onDeleted={onClose} /> : null}
      </WindowBody>
    </>
  );
}

// Ce que dit la pastille choisie : les actions et les pièces si c'est l'étape en cours, sinon un constat.
function StepPanel({ repair, step, steps }: { repair: RepairDetail; step: RepairStep; steps: RepairStep[] }) {
  if (step.state === "current") return <StepActions repair={repair} />;

  if (step.state === "exit") {
    return <p>Le devis a été refusé : l&apos;appareil sort du circuit de réparation. Il n&apos;y a plus qu&apos;à le rendre au client, sans réparation.</p>;
  }

  if (step.state === "skipped") {
    return <p className="text-ink-muted">Pas de devis : l&apos;appareil est sous garantie, ou le client était d&apos;accord au comptoir.</p>;
  }

  if (step.state === "done") {
    const reached = repair.events.find((event) => event.status === step.status);
    return <p className="text-ink-muted">Étape terminée{reached ? ` le ${formatDate(reached.createdAt)}` : ""}.</p>;
  }

  // Une étape à venir : on dit où en est la fiche.
  const current = steps.find((other) => other.state === "current" || other.state === "exit");
  return <p className="text-ink-muted">{current ? `Pas encore : la fiche est à l'étape « ${current.label} ». Celle-ci viendra ensuite.` : "Cette fiche n'avancera plus."}</p>;
}

// Les actions de l'étape où en est la fiche, et seulement elles : les passages d'étape permis à ce rôle, le
// remplacement sous garantie, puis les pièces (qu'on ajoute tant que l'appareil n'est pas Prêt). À « Reçu » et « Devis à
// valider » (21/11), on commence par ce qu'on saisit, les pièces puis le prix, et les boutons du devis viennent après.
function StepActions({ repair }: { repair: RepairDetail }) {
  // Ce que ce rôle voit et fait (étape 5) : l'API refuse le reste.
  const role = useAdminRole();
  const caps = repairCapabilities(role);
  const targets = allowedTargets(role, repair.nextStatuses);
  const [returning, setReturning] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [change, changing] = useChangeRepairStatusMutation();
  const replaceable = canReplace(repair, caps.replacesDevice);
  const entryFirst = repair.status === "received" || repair.status === "quote";
  // Hors garantie, proposer le devis ou enregistrer l'accord du client demande un prix ou une pièce (l'API refuse sinon).
  const showPrice = entryFirst && !repair.underWarranty && caps.editsRepair;
  const waitsForQuote = (status: RepairStatus) => (status === "quote" || status === "in_repair") && !repair.underWarranty && !quoteReady(repair);

  const actions = (
    <>
      {showPrice && !quoteReady(repair) ? <p className="text-sm text-ink-muted">Ajoutez la pièce à changer ou fixez le prix de la réparation, puis proposez le devis au client.</p> : null}
      {targets.length > 0 || replaceable ? (
        <DialogFooter>
          {targets.map((status, index) => {
            const label = actionLabel(repair.status, status, repair.underWarranty);
            const className = `btn ${index === 0 ? "btn-primary" : "btn-secondary"}`;
            // « Rendre l'appareil » a sa propre fenêtre (le paiement) ; « Devis refusé » une confirmation d'abord.
            if (status === "returned") {
              return (
                <button key={status} type="button" className={className} onClick={() => setReturning(true)}>
                  {label}
                </button>
              );
            }
            const warning = confirmText(status, repair.parts);
            return warning ? (
              <ConfirmDialog key={status} trigger={label} triggerClassName={className} title={`${label} ?`} confirmLabel={label} onConfirm={() => change({ id: repair.id, status })}>
                {warning}
              </ConfirmDialog>
            ) : (
              <button key={status} type="button" className={className} disabled={changing.isLoading || waitsForQuote(status)} onClick={() => change({ id: repair.id, status })}>
                {label}
              </button>
            );
          })}
          {replaceable ? (
            <button type="button" className="btn btn-secondary" onClick={() => setReplacing(true)}>
              Remplacer l&apos;appareil
            </button>
          ) : null}
          {changing.error ? (
            <p role="alert" className="field-error w-full">
              {errorMessage(changing.error)}
            </p>
          ) : null}
        </DialogFooter>
      ) : (
        <p className="text-ink-muted">{REPAIR_STATUS_LABELS[repair.status]} : rien à faire ici pour votre rôle.</p>
      )}
    </>
  );

  return (
    <>
      {/* Sur PC, la panne et le prix à gauche, les pièces à droite : la fiche tient sans défiler. */}
      <div className="window-cols">
        <div className="space-y-5">
          <RepairSheet repair={repair} />
          {showPrice ? <RepairQuote repair={repair} /> : null}
          {actions}
        </div>
        <RepairParts repair={repair} />
      </div>

      <RepairReturnDialog open={returning} repair={repair} onClose={() => setReturning(false)} />
      <RepairReplaceDialog open={replacing} repair={repair} onClose={() => setReplacing(false)} />
    </>
  );
}

// L'onglet Détails : le client, la panne, les pièces et le prix, l'historique des étapes, puis la
// modification et la suppression de la fiche.
function Details({ repair, onDeleted }: { repair: RepairDetail; onDeleted: () => void }) {
  const role = useAdminRole();
  const caps = repairCapabilities(role);
  const [editing, setEditing] = useState(false);
  const [remove, removing] = useDeleteRepairMutation();
  const total = caps.seesClientMoney ? repairTotal(repair) : 0;

  return (
    <div className="space-y-6">
      <div className="window-cols">
        <dl className="facts">
          <Row label="Client" value={repair.fullName} />
          <div>
            <dt>Téléphone</dt>
            <dd>
              <a href={`tel:${repair.phone}`} className="-my-3 inline-flex min-h-11 items-center text-blue-ink underline">
                {repair.phone}
              </a>
            </dd>
          </div>
          <Row label="Couleur" value={repair.deviceColor} />
          <Row label="État à l'arrivée" value={repair.deviceState} />
          <Row label="Panne décrite" value={repair.issue} />
          <Row label="Accessoires" value={repair.accessories} />
          {repair.originOrderNumber !== null ? <Row label="Vente d'origine" value={`Commande ${repair.originOrderReference ?? repair.originOrderNumber}`} /> : null}
          {repair.note ? <Row label="Note du technicien" value={repair.note} /> : null}
        </dl>

        <div className="space-y-6">
          <RepairParts repair={repair} readOnly />
          {caps.seesClientMoney ? (
            <p className="amount-line">
              <span>
                <span className="block font-semibold">Prix pour le client</span>
                <span className="text-sm text-ink-muted">Main-d&apos;œuvre {repair.laborPrice === null ? "à fixer" : formatPrice(repair.laborPrice)}</span>
              </span>
              <strong>{repair.underWarranty ? "Gratuit" : formatPrice(total)}</strong>
            </p>
          ) : null}
          <section aria-label="Étapes de la fiche">
            <h3 className="text-base">Historique</h3>
            <dl className="facts">
              {repair.events.map((event, index) => (
                <div key={`${event.status}-${index}`}>
                  <dt>
                    {formatDate(event.createdAt)}
                    {answeredByClient(event) ? ", par le client" : ""}
                  </dt>
                  <dd>{REPAIR_STATUS_LABELS[event.status]}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>

      <DialogFooter>
        {caps.deletesRepair && repair.replacementOrderNumber === null ? (
          <ConfirmDialog
            trigger="Supprimer"
            triggerClassName="btn btn-danger mr-auto"
            title={`Supprimer ${repair.reference} ?`}
            confirmLabel="Supprimer"
            onConfirm={async () => {
              try {
                await remove(repair.id).unwrap();
                onDeleted();
              } catch {
                // L'erreur est affichée sous les boutons.
              }
            }}
          >
            {repair.status === "returned"
              ? "La réparation est rendue : l'argent encaissé est rendu par une correction de la caisse du jour (elle doit être ouverte), les pièces sorties reviennent au stock et une trace reste dans l'Historique."
              : "Les pièces déjà sorties du stock y reviennent. Le journal des pièces garde la trace."}
          </ConfirmDialog>
        ) : null}
        {repair.status !== "returned" && (caps.editsRepair || role === "technician") ? (
          <button type="button" className="btn btn-secondary" onClick={() => setEditing(true)}>
            Modifier
          </button>
        ) : null}
        {removing.error ? (
          <p role="alert" className="field-error w-full">
            {errorMessage(removing.error)}
          </p>
        ) : null}
      </DialogFooter>

      <RepairEditDialog open={editing} noteOnly={!caps.editsRepair} repair={repair} onClose={() => setEditing(false)} />
    </div>
  );
}
