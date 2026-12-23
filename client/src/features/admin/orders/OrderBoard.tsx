"use client";

import { useState } from "react";
import { CalendarIcon, CallIcon, CheckIcon, RouteIcon, WalletIcon } from "@/components/ui/icons";
import type { AdminOrderRow } from "@/features/admin/api/ordersApi";
import OfflineBadge from "@/features/admin/OfflineBadge";
import Loading from "@/features/admin/ui/Loading";
import { formatDate, formatPrice } from "@/lib/format";
import { pickupLabel } from "@/lib/pickupLabel";
import { orderTime, type BoardColumn } from "./boardColumns";

// Le tableau des commandes (23/12), partagé par Livraisons et Réservations : une colonne par étape, une carte par client. On
// voit d'un coup où ça bloque, et une commande avance de gauche à droite. Toucher une carte ouvre sa fenêtre, qui porte les
// actions : rien ne se glisse, un geste raté changerait l'état d'une vraie commande.
// La place décide de la forme, pas l'appareil (requête de conteneur, styles/admin-board.css) : quand les colonnes ne tiennent
// pas côte à côte, les étapes deviennent une frise à toucher avec leur compteur, et on voit une étape à la fois.
export default function OrderBoard({
  columns,
  first,
  busy,
  searching,
  hidden = 0,
  now,
  onOpen,
}: {
  columns: BoardColumn[] | undefined;
  // L'étape demandée par un lien (« En préparation » du tableau de bord).
  first?: string | null;
  busy: boolean;
  searching: boolean;
  // Les commandes que la liste n'a pas reçues (le serveur en rend 50 au plus par liste).
  hidden?: number;
  // L'heure de la dernière réponse du serveur : elle dit quelles commandes sont d'aujourd'hui.
  now: number | undefined;
  onOpen: (id: number) => void;
}) {
  const [chosen, setChosen] = useState(first);
  if (!columns) return <Loading />;
  // Tant qu'on n'a rien choisi : la première étape où il y a quelque chose à faire.
  const shown = columns.find((column) => column.key === chosen) ?? columns.find((column) => column.orders.length > 0) ?? columns[0];

  return (
    <div className="board" aria-busy={busy}>
      <div role="group" aria-label="Étape à voir" className="board-steps">
        {columns.map((column) => (
          <button key={column.key} type="button" data-tone={column.orders.length > 0 ? column.tone : "muted"} aria-pressed={column === shown} onClick={() => setChosen(column.key)}>
            <span className="board-count">{column.orders.length}</span>
            {column.label}
          </button>
        ))}
      </div>

      <div className="board-columns">
        {columns.map((column) => (
          <section key={column.key} aria-label={column.label} className="board-column" data-tone={column.tone} data-shown={column === shown}>
            <header className="board-head">
              <span className="neon-tube board-tube" aria-hidden="true" />
              <h2>{column.label}</h2>
              <span className="board-count">{column.orders.length}</span>
              <p>{column.todo}</p>
              {/* Une somme incomplète serait fausse : elle ne s'affiche que si toutes les commandes sont là. */}
              {column.orders.length > 0 && hidden === 0 ? (
                <p className="board-sum">{formatPrice(column.orders.reduce((sum, order) => sum + order.total, 0))}</p>
              ) : null}
            </header>
            {column.orders.length === 0 ? (
              <p className="board-empty">
                {searching ? null : <CheckIcon size={18} />}
                {searching ? "Aucun résultat à cette étape." : column.empty}
              </p>
            ) : (
              <ColumnCards orders={column.orders} now={now} onOpen={onOpen} />
            )}
          </section>
        ))}
      </div>

      {hidden > 0 ? (
        <p className="mt-3 text-sm text-ink-muted">
          Il y en a encore {hidden} : cherchez un numéro, un téléphone ou un nom pour les trouver.
        </p>
      ) : null}
    </div>
  );
}

// Trois commandes par étape, puis trois de plus à chaque clic (23/12, demande de Mehdi) : la page reste courte. Le nombre et la
// somme en haut de la colonne comptent toujours toutes les commandes de l'étape.
const STEP = 3;

function ColumnCards({ orders, now, onOpen }: { orders: AdminOrderRow[]; now: number | undefined; onOpen: (id: number) => void }) {
  const [visible, setVisible] = useState(STEP);
  const left = orders.length - visible;
  return (
    <>
      <ul className="board-cards">
        {orders.slice(0, visible).map((order) => (
          <li key={order.id}>
            <OrderCard order={order} now={now} onOpen={onOpen} />
          </li>
        ))}
      </ul>
      {left > 0 ? (
        <button type="button" className="board-more" onClick={() => setVisible(visible + STEP)}>
          Afficher plus
          <span className="font-normal text-ink-muted">
            {left} restante{left > 1 ? "s" : ""}
          </span>
        </button>
      ) : null}
    </>
  );
}

function OrderCard({ order, now, onOpen }: { order: AdminOrderRow; now: number | undefined; onOpen: (id: number) => void }) {
  return (
    <button type="button" className="board-card" onClick={() => onOpen(order.id)}>
      <span className="text-[0.9375rem] leading-snug font-bold">{order.fullName}</span>
      <span className="board-line">
        <Reception order={order} />
      </span>
      <span className="board-line">
        <CallIcon size={15} />
        <span className="tabular-nums">{order.phone}</span>
        <time dateTime={order.createdAt} title={`Passée le ${formatDate(order.createdAt)}`} className="ml-auto shrink-0 text-xs tabular-nums">
          {orderTime(order.createdAt, now)}
        </time>
      </span>
      <span className="board-foot">
        <span className="min-w-0">
          {order.reference}
          <OfflineBadge syncedAt={order.offlineSyncedAt} soldAt={order.createdAt} />
        </span>
        <span className="board-price">{formatPrice(order.total)}</span>
      </span>
    </button>
  );
}

// Ce qui distingue une commande d'une autre à son étape : la wilaya, l'avance ou l'heure du passage.
function Reception({ order }: { order: AdminOrderRow }) {
  if (order.type === "delivery") {
    return (
      <>
        <RouteIcon size={15} />
        <span className="truncate">{order.wilaya ?? "Wilaya à préciser"}</span>
      </>
    );
  }
  if (order.reservationMode === "unlimited") {
    return (
      <>
        <WalletIcon size={15} />
        <span className="truncate">Avance {formatPrice(order.advanceAmount ?? 0)}</span>
      </>
    );
  }
  return (
    <>
      <CalendarIcon size={15} />
      <span className="truncate">{order.pickupDate && order.pickupTime ? pickupLabel(order.pickupDate.slice(0, 10), order.pickupTime) : "Passage à fixer"}</span>
    </>
  );
}
