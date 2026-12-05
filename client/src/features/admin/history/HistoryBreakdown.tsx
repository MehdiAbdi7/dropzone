import Link from "next/link";
import { PAYMENT_METHOD_LABELS } from "@/config/catalog";
import type { History, HistoryChannelType } from "@/features/admin/api/historyApi";
import { formatPrice } from "@/lib/format";
import type { PaymentMethod } from "@/types/api";
import { CHANNEL_LABELS, CHANNEL_ORDER } from "./HistoryChannels";

const METHODS = Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[];

// Une ligne de répartition : le nom, une barre proportionnelle à la plus grande valeur, le montant. Un montant négatif
// (un échange où le magasin a rendu de l'argent) a une barre vide : sa longueur ne peut pas être négative.
function Row({ label, value, max, extra }: { label: string; value: number; max: number; extra?: string }) {
  const share = max > 0 ? Math.max(value, 0) / max : 0;
  return (
    <>
      <span className="flex min-w-0 items-baseline justify-between gap-2">
        <span className="truncate font-semibold">{label}</span>
        <span className="shrink-0 font-bold tabular-nums">{formatPrice(value)}</span>
      </span>
      <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
        <span className="block h-full rounded-full bg-blue" style={{ width: `${share * 100}%` }} />
      </span>
      {extra ? <span className="mt-0.5 block text-xs text-ink-muted">{extra}</span> : null}
    </>
  );
}

// D'où vient l'argent : par canal (un clic filtre toute la page sur ce canal) et par moyen de paiement.
export function ChannelsBreakdown({
  channels,
  current,
  hrefFor,
}: {
  channels: History["channels"];
  current: HistoryChannelType | undefined;
  hrefFor: (type: HistoryChannelType) => string;
}) {
  const max = Math.max(0, ...CHANNEL_ORDER.map((type) => channels[type].collected));
  return (
    <section aria-labelledby="by-channel" className="card min-w-0 space-y-3 p-4 sm:p-5">
      <h2 id="by-channel" className="text-lg">
        Par canal
      </h2>
      <ul className="space-y-1">
        {CHANNEL_ORDER.map((type) => {
          const channel = channels[type];
          return (
            <li key={type}>
              <Link
                href={hrefFor(type)}
                replace
                scroll={false}
                aria-current={current === type ? "page" : undefined}
                className="block rounded-lg px-2 py-1.5 text-sm hover:bg-surface-2 aria-[current=page]:bg-blue-soft"
              >
                <Row
                  label={CHANNEL_LABELS[type]}
                  value={channel.collected}
                  max={max}
                  extra={`${channel.salesCount} ${type === "repair" ? "rendue" : "vente"}${channel.salesCount > 1 ? "s" : ""}${
                    channel.returnFees > 0 ? ` · frais de retour −${formatPrice(channel.returnFees)}` : ""
                  }`}
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function MethodsBreakdown({ totals }: { totals: History["totals"] }) {
  const used = METHODS.filter((method) => totals.byMethod[method] !== 0);
  const max = Math.max(0, ...used.map((method) => totals.byMethod[method]));
  return (
    <section aria-labelledby="by-method" className="card min-w-0 space-y-3 p-4 sm:p-5">
      <h2 id="by-method" className="text-lg">
        Par moyen de paiement
      </h2>
      {used.length === 0 ? (
        <p className="text-sm text-ink-muted">Rien n&apos;a été encaissé sur cette période.</p>
      ) : (
        <ul className="space-y-2.5 px-2 text-sm">
          {used.map((method) => (
            <li key={method}>
              <Row label={PAYMENT_METHOD_LABELS[method]} value={totals.byMethod[method]} max={max} />
            </li>
          ))}
        </ul>
      )}
      {totals.returnFees > 0 || totals.byKind.correction !== 0 ? (
        <dl className="space-y-1 border-t border-line px-2 pt-2 text-sm">
          {totals.returnFees > 0 ? (
            <div className="flex justify-between gap-3">
              <dt className="text-ink-muted">dont frais de retour</dt>
              <dd className="font-semibold tabular-nums">−{formatPrice(totals.returnFees)}</dd>
            </div>
          ) : null}
          {totals.byKind.correction !== 0 ? (
            <div className="flex justify-between gap-3">
              <dt className="text-ink-muted">dont corrections</dt>
              <dd className="font-semibold tabular-nums">{formatPrice(totals.byKind.correction)}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}
    </section>
  );
}
