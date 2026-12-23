"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeftIcon } from "@/components/ui/icons";
import { ORDER_TYPE_LABELS, STATUS_LABELS } from "@/config/catalog";
import { useAdminOrderQuery, type AdminOrder } from "@/features/admin/api/ordersApi";
import { acknowledge } from "@/features/admin/alerts/acknowledged";
import { invoiceAvailable } from "@/features/admin/invoice/invoiceRules";
import { documentsFor } from "@/lib/documents/documents";
import DocumentsWindow from "@/features/admin/documents/DocumentsWindow";
import { formatDate } from "@/lib/format";
import EditOrderForm from "./EditOrderForm";
import OrderDetails from "./OrderDetails";
import { CallSheet } from "./OrderInfo";
import OrderPhotos from "./OrderPhotos";
import ReceiptViewer from "./ReceiptViewer";
import StepActions from "./StepActions";
import { takenByLabel } from "./orderLabels";
import { initialStep, orderSteps, type OrderStep } from "./orderSteps";
import type { SentNotice } from "./reservationStage";
import { useSentNotice } from "./useSentNotice";
import { returnedDevice } from "./OrderTradeIn";
import { canAccess, canEdit } from "@/features/admin/access";
import { useAdminRole } from "@/features/admin/AdminRoleContext";
import PaperButtons from "@/features/admin/documents/PaperButtons";
import OfflineBadge from "@/features/admin/OfflineBadge";
import Loading from "@/features/admin/ui/Loading";
import Stepper from "@/features/admin/ui/Stepper";
import Window, { WindowBody, WindowHead } from "@/features/admin/ui/Window";

// La fenêtre d'une commande, ouverte au clic sur sa carte. Elle s'ouvre sur l'étape où en est la commande : le client, ce
// qu'il achète et le bouton de l'étape ; la frise permet de voir les autres. `id` vient de l'adresse (`?commande=12`) : null =
// fermée.
export default function OrderWindow({ id, onClose, details = false }: { id: number | null; onClose: () => void; details?: boolean }) {
  // Un geste qui ne change pas l'étape ne se voit pas dans la fenêtre : elle se ferme et le message reste sur la page.
  const notice = useSentNotice();
  function finish(sent: SentNotice) {
    notice.show(sent);
    onClose();
  }

  return (
    <>
      <Window open={id !== null} label="Commande" onClose={onClose}>
        {id !== null ? <OrderWindowBody id={id} onClose={onClose} onSent={finish} details={details} /> : null}
      </Window>
      {notice.element}
    </>
  );
}

function OrderWindowBody({ id, onClose, onSent, details }: { id: number; onClose: () => void; onSent: (notice: SentNotice) => void; details: boolean }) {
  const { data: order, isError } = useAdminOrderQuery(id);

  if (isError) {
    return (
      <>
        <WindowHead title="Commande introuvable" onClose={onClose} />
        <WindowBody>
          <p role="alert">Elle a peut-être été supprimée, ou l&apos;appareil n&apos;a pas de réseau.</p>
        </WindowBody>
      </>
    );
  }
  if (!order)
    return (
      <>
        <WindowHead title="Commande" onClose={onClose} />
        <WindowBody>
          <Loading />
        </WindowBody>
      </>
    );

  // `key` = l'état : quand la commande change d'étape (le bouton vient de servir), la fenêtre se
  // replace sur la nouvelle étape en cours, au lieu de rester sur l'ancienne.
  // L'avance reçue ne change pas l'état de l'API (encore « réservée ») mais fait passer à l'étape « Confirmée ».
  return <OrderContent onSent={onSent} key={`${order.status}-${order.advancePaidAt ? "confirmee" : ""}`} order={order} onClose={onClose} details={details} />;
}

type View = "steps" | "details" | "edit";

// `details` : une vente relue depuis les Statistiques s'ouvre sur son détail, pas sur ses étapes (16/12).
function OrderContent({ order, onClose, onSent, details }: { order: AdminOrder; onClose: () => void; onSent: (notice: SentNotice) => void; details: boolean }) {
  const role = useAdminRole();
  // Qui ne traite pas les commandes ne reçoit que les factures du comptoir (le serveur le vérifie).
  // Le Magasin remet aussi les réservations : leur facture est à lui (16/12).
  const counterSale = order.type === "in_store" || order.type === "exchange" || (role === "store_manager" && order.type === "pickup");
  const seesInvoice = canEdit(role, "/admin/commandes") || (counterSale && canAccess(role, "/admin/facture"));
  const steps = orderSteps(order.type, order.status, { unlimited: order.reservationMode === "unlimited", confirmed: Boolean(order.advancePaidAt) });
  const [selected, setSelected] = useState(() => initialStep(steps));
  // Sans étapes (une vente au magasin), seul « Détails » existe.
  const [view, setView] = useState<View>(details || steps.length === 0 ? "details" : "steps");

  // Ouvrir une commande en attente, c'est l'avoir vue : l'alerte (son et bannière) se tait pour elle.
  const { id, status } = order;
  useEffect(() => {
    if (status === "pending" || status === "reserved") acknowledge([id]);
  }, [id, status]);

  const step = steps[selected];

  const canManage = canEdit(role, "/admin/commandes");
  const paper = { ...order, tradeIns: order.tradeIns.map(returnedDevice), method: order.payments?.at(-1)?.method ?? null, advance: order.advancePaidAt ? (order.advanceAmount ?? undefined) : undefined };
  const invoice = seesInvoice && invoiceAvailable(order);
  // Les photos pour le client se prennent tant que la commande attend : le bouton le dit.
  const photos = canManage && (order.status === "pending" || (order.type === "pickup" && order.status === "reserved" && !order.advancePaidAt));
  const hasPapers = photos || invoice || documentsFor(paper).length > 0;

  return (
    <>
      <WindowHead
        title={
          <>
            Commande {order.reference}
            <OfflineBadge syncedAt={order.offlineSyncedAt} soldAt={order.createdAt} />
          </>
        }
        sub={[`${ORDER_TYPE_LABELS[order.type]} du ${formatDate(order.createdAt)}`, takenByLabel(order)].filter(Boolean).join(". ")}
        closeLabel="Fermer la commande"
        onClose={onClose}
      />

      <WindowBody>
        {steps.length > 0 ? (
          <Stepper
            label="Étapes de la commande"
            steps={steps}
            selected={view === "steps" ? selected : null}
            onSelect={(index) => {
              setSelected(index);
              setView("steps");
            }}
          />
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          {steps.length > 0 ? (
            <div role="group" aria-label="Vue de la commande" className="segmented w-auto [&>button]:px-4">
              <button type="button" aria-pressed={view === "steps"} onClick={() => setView("steps")}>
                Étape
              </button>
              <button type="button" aria-pressed={view !== "steps"} onClick={() => setView("details")}>
                Détails
              </button>
            </div>
          ) : null}
          {hasPapers ? (
            <DocumentsWindow label={photos ? "Photos et documents" : "Documents"}>
              {/* Les photos de l'appareil sont réservées à qui traite les commandes (le serveur le vérifie). Le reçu du
                  client, lui, est dans le bloc de la réservation (étape « Réservée »), pas ici (20/12). */}
              {canManage ? <OrderPhotos order={order} /> : null}
              <PaperButtons paper={paper} />
              {/* La facture (lot 6) : livraison à partir de « En préparation », retrait une fois récupéré, vente et
                  échange tout de suite. Préremplie avec toutes les infos de la commande. */}
              {invoice ? (
                <Link href={`/admin/facture/${order.id}`} target="_blank" className="btn btn-secondary btn-small">
                  Facture A4
                </Link>
              ) : null}
            </DocumentsWindow>
          ) : null}
        </div>

        {view === "steps" && step ? <StepPanel order={order} step={step} steps={steps} onSent={onSent} /> : null}
        {view === "details" ? <OrderDetails order={order} onEdit={() => setView("edit")} onDeleted={onClose} /> : null}
        {view === "edit" ? (
          <div className="space-y-4">
            <button type="button" className="btn btn-secondary btn-small gap-1.5" onClick={() => setView("details")}>
              <ArrowLeftIcon size={16} />
              Retour aux détails
            </button>
            <EditOrderForm order={order} onDone={() => setView("details")} />
          </div>
        ) : null}
      </WindowBody>
    </>
  );
}

// Ce que dit la pastille choisie : les actions si c'est l'étape en cours, sinon un constat.
const EXIT_TEXT: Partial<Record<AdminOrder["status"], string>> = {
  cancelled: "Cette commande a été annulée. Le stock de chaque article est revenu.",
  returned: "Le colis est revenu : le stock est remis en vente et les frais de retour sont comptés dans l'historique.",
  expired: "La réservation a expiré (avance non versée à temps, ou client non venu) et le stock est revenu.",
};

const FINISHED_TEXT: Partial<Record<AdminOrder["status"], string>> = {
  collected: "L'argent de cette livraison est arrivé. Il est compté dans l'historique, onglet Livraisons.",
  picked_up: "Le client est venu : le paiement est entré dans la caisse du jour.",
};

function StepPanel({ order, step, steps, onSent }: { order: AdminOrder; step: OrderStep; steps: OrderStep[]; onSent: (notice: SentNotice) => void }) {
  const canAct = canEdit(useAdminRole(), "/admin/commandes");
  if (step.state === "current") {
    // En consultation : la fiche du client, jamais les boutons.
    if (!canAct) return <CallSheet order={order} />;
    // Le client et ses articles passent avant les boutons, à chaque étape : on l'appelle, on prépare son colis, on le relance.
    return (
      <div className="space-y-5">
        <CallSheet order={order} />
        <StepActions order={order} onSent={onSent} />
      </div>
    );
  }

  if (step.state === "exit") return <p>{EXIT_TEXT[order.status] ?? STATUS_LABELS[order.status]}</p>;

  if (step.state === "done") {
    const finished = step.status === order.status;
    // L'étape « Réservée » d'un retrait garde le reçu consultable une fois la réservation confirmée ou récupérée.
    const keepsReceipt = order.type === "pickup" && step.status === "reserved" && step.label === "Réservée" && canAct;
    return (
      <div className="space-y-3">
        <p className="text-ink-muted">{finished ? (FINISHED_TEXT[order.status] ?? "Étape terminée.") : "Étape terminée."}</p>
        {keepsReceipt ? <ReceiptViewer order={order} /> : null}
      </div>
    );
  }

  // Une étape à venir : on dit où en est la commande (une commande sortie n'avance plus).
  const current = steps.find((other) => other.state === "current");
  return (
    <p className="text-ink-muted">
      {current ? `Pas encore : la commande est à l'étape « ${current.label} ». Celle-ci viendra ensuite.` : "Cette commande est sortie du circuit : elle n'avancera plus."}
    </p>
  );
}
