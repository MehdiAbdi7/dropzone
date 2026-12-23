"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { WithFooter } from "@/components/ui/DialogFooter";
import { CloseIcon } from "@/components/ui/icons";
import { ORDER_TYPE_LABELS, STATUS_LABELS } from "@/config/catalog";
import { useAdminOrderQuery, type AdminOrder } from "@/features/admin/api/ordersApi";
import { acknowledge } from "@/features/admin/alerts/acknowledged";
import { invoiceAvailable } from "@/features/admin/invoice/invoiceRules";
import { documentsFor } from "@/lib/documents/documents";
import DocumentsWindow from "@/features/admin/documents/DocumentsWindow";
import { isOwnCloseEvent } from "@/features/admin/products/dialogEvents";
import { formatDate } from "@/lib/format";
import EditOrderForm from "./EditOrderForm";
import OrderDetails from "./OrderDetails";
import { CallSheet } from "./OrderInfo";
import OrderPhotos from "./OrderPhotos";
import OrderStepper from "./OrderStepper";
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

// La fenêtre d'une commande, ouverte au clic sur une ligne du tableau. Au centre sur ordinateur, une
// feuille qui monte du bas sur téléphone (`.order-window`). Elle s'ouvre sur l'étape où en est la
// commande ; la frise permet de voir les autres étapes. L'élément natif <dialog> gère le fond, le
// focus et la touche Échap. `id` vient de l'adresse (`?commande=12`) : null = fermée.
export default function OrderWindow({ id, onClose, details = false }: { id: number | null; onClose: () => void; details?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const open = id !== null;
  // Un geste qui ne change pas l'étape ne se voit pas dans la fenêtre : elle se ferme et le message reste sur la page.
  const notice = useSentNotice();
  function finish(sent: SentNotice) {
    notice.show(sent);
    onClose();
  }

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  return (
    <>
      <dialog
        ref={dialog}
        // Seulement sa propre fermeture : celle d'une fenêtre ouverte dedans (la fiche d'un article) remonte jusqu'ici.
        onClose={(event) => {
          if (isOwnCloseEvent(event)) onClose();
        }}
        aria-label="Commande"
        className="order-window border border-line bg-surface p-0 text-ink backdrop:bg-black/70"
      >
        {/* Le contenu n'est monté que fenêtre ouverte : chaque ouverture repart de la commande telle qu'elle est. */}
        <WithFooter>{id !== null ? <OrderWindowBody id={id} onClose={onClose} onSent={finish} details={details} /> : null}</WithFooter>
      </dialog>
      {notice.element}
    </>
  );
}

function OrderWindowBody({ id, onClose, onSent, details }: { id: number; onClose: () => void; onSent: (notice: SentNotice) => void; details: boolean }) {
  const { data: order, isError } = useAdminOrderQuery(id);

  if (isError) {
    return (
      <div className="space-y-4 p-6">
        <p role="alert">Cette commande est introuvable.</p>
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          Fermer
        </button>
      </div>
    );
  }
  if (!order) return <p className="p-6 text-ink-muted">Chargement…</p>;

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
    <div>
      <header className="sticky top-0 z-20 flex items-start justify-between gap-3 border-b border-line border-l-4 border-l-blue bg-surface px-5 py-3">
        <div className="min-w-0">
          <h2 className="text-lg">
            Commande {order.reference}
            <OfflineBadge syncedAt={order.offlineSyncedAt} soldAt={order.createdAt} />
          </h2>
          <p className="text-sm text-ink-muted">
            {ORDER_TYPE_LABELS[order.type]} · {formatDate(order.createdAt)}
          </p>
          {takenByLabel(order) ? <p className="text-sm font-semibold">{takenByLabel(order)}</p> : null}
        </div>
        <button type="button" className="icon-btn shrink-0" aria-label="Fermer la commande" onClick={onClose}>
          <CloseIcon />
        </button>
      </header>

      <div className="space-y-5 p-5">
        {steps.length > 0 ? (
          <OrderStepper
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
            <button type="button" className="text-sm text-blue-ink underline" onClick={() => setView("details")}>
              ← Retour aux détails
            </button>
            <EditOrderForm order={order} onDone={() => setView("details")} />
          </div>
        ) : null}
      </div>
    </div>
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
    // En consultation : la fiche du client quand il y en a une, jamais les boutons.
    if (!canAct) {
      return order.status === "pending" || order.status === "reserved" ? <CallSheet order={order} /> : <p className="text-ink-muted">Étape en cours : {step.label}.</p>;
    }
    // « À confirmer » (le client attend un appel) et « Réservée » (il vient au magasin) : la fiche du
    // client passe avant les boutons.
    return order.status === "pending" || order.status === "reserved" ? (
      <div className="space-y-5">
        <CallSheet order={order} />
        <StepActions order={order} onSent={onSent} />
      </div>
    ) : (
      <StepActions order={order} onSent={onSent} />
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
