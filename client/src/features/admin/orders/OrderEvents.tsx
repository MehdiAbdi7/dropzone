import type { AdminOrder } from "@/features/admin/api/ordersApi";
import { formatDate, formatPrice } from "@/lib/format";

// Les modifications faites à la commande après coup : quand, quoi, de combien. Rien ne s'efface.
export default function OrderEvents({ events }: { events: AdminOrder["events"] }) {
  if (events.length === 0) return null;
  return (
    <section aria-labelledby="events-title">
      <h3 id="events-title" className="text-base">
        Modifications
      </h3>
      <ul className="divide-y divide-line text-sm">
        {events.map((event) => (
          <li key={event.id} className="space-y-0.5 py-2.5">
            <p>{event.summary}</p>
            <p className="text-xs text-ink-muted">
              {formatDate(event.createdAt)}
              {event.amountDelta !== 0 ? `, ${event.amountDelta > 0 ? "+" : ""}${formatPrice(event.amountDelta)}` : ""}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
