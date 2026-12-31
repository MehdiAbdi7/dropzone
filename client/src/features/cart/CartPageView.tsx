"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import ProductImage from "@/components/ui/ProductImage";
import Spinner from "@/components/ui/Spinner";
import { CartIcon } from "@/components/ui/icons";
import { CONDITION_LABELS } from "@/config/catalog";
import { warrantyLabel } from "@/config/warranty";
import NeonStage from "@/features/home/NeonStage";
import { reportRows } from "@/features/orders/orderLines";
import { formatOptions, formatPrice } from "@/lib/format";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { useHydrated } from "@/lib/useHydrated";
import { clearCart, MAX_PER_LINE, removeItem, setQuantity } from "./cartSlice";
import { windowLines, type WindowLine } from "./cartSnapshot";
import CartSummary from "./CartSummary";
import QuantityStepper from "./QuantityStepper";
import { useCartPreview } from "./useCartPreview";

// La page du panier (01/12, demande du patron) : elle remplace l'ancienne fenêtre. Les lignes s'affichent tout de suite avec
// la description gardée dans le navigateur (cartSnapshot.ts) ; les prix, le total et « Commander » attendent le serveur, qui
// reste la seule source des prix (le front ne calcule rien). Sur ordinateur, le récapitulatif reste collé à droite ; sur
// téléphone il suit la liste.
// `shelves` : les rayons, sous un panier vide, sur téléphone et tablette debout (31/12, demande de Mehdi) : on repart d'un seul toucher.
export default function CartPageView({ shelves }: { shelves: ReactNode }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { items, hydrated: loaded } = useAppSelector((state) => state.cart);
  const hydrated = useHydrated() && loaded;
  const { data: preview, isError, isFetching, refetch } = useCartPreview({ skip: !hydrated });

  const empty = hydrated && items.length === 0;
  const lines = hydrated ? windowLines(items, preview) : [];
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  // Le total n'est montré que s'il correspond au panier affiché : pendant qu'un « − + » est recalculé, l'ancien serait faux.
  const settled = Boolean(preview) && !isFetching;

  return (
    // Le même décor et le même titre que la page de suivi (29/12, demande de Mehdi).
    <NeonStage title="Mon panier" intro={count > 0 ? `${count} article${count > 1 ? "s" : ""}` : undefined}>
      <div className="w-full space-y-6">
        {!hydrated ? <p className="text-ink-muted">Chargement du panier…</p> : null}

        {empty ? (
          <>
            <section className="card neon-deco mx-auto flex max-w-xl flex-col items-center gap-4 p-10 text-center max-sm:gap-3 max-sm:p-6">
              <span className="grid size-16 place-items-center rounded-full bg-blue-soft text-blue-ink">
                <CartIcon size={30} />
              </span>
              <h2 className="text-xl">Votre panier est vide</h2>
              <p className="text-ink-muted">Choisissez un appareil dans la Boutique : vous le retrouverez ici avant de commander.</p>
              <Link href="/boutique" className="btn btn-primary">
                Aller à la Boutique
              </Link>
            </section>
            <section aria-labelledby="cart-shelves" className="space-y-4 landscape:hidden">
              <h2 id="cart-shelves" className="text-center text-lg">Ou choisissez un rayon</h2>
              {shelves}
            </section>
          </>
        ) : null}

        {isError ? (
          <div role="alert" className="card flex flex-wrap items-center justify-between gap-3 p-4">
            <p>Le panier n&apos;a pas pu être calculé.</p>
            <button type="button" className="btn btn-secondary btn-small" onClick={() => refetch()}>
              Réessayer
            </button>
          </div>
        ) : null}

        {!empty && hydrated ? (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <section aria-label="Articles du panier" className="space-y-3">
              {preview?.notices.map((notice) => (
                <p key={notice} role="status" className="rounded-lg border border-amber bg-amber-soft p-3 text-sm">
                  {notice}
                </p>
              ))}
              {preview?.unavailable.map((reference) => {
                const name = items.find((item) => item.reference === reference)?.snapshot?.name;
                return (
                  <div key={reference} className="card flex flex-wrap items-center justify-between gap-3 border-red p-4 text-sm">
                    <span>
                      <span className="font-semibold">{name ?? "Article"} : retiré de la boutique</span>{" "}
                      <span className="text-ink-muted">(référence {reference})</span>
                    </span>
                    <button type="button" className="text-red underline" onClick={() => dispatch(removeItem(reference))}>
                      Retirer
                    </button>
                  </div>
                );
              })}
              <ul className="space-y-3">
                {lines.map((line) => (
                  <CartLineCard key={line.reference} line={line} />
                ))}
              </ul>
            </section>

            {/* Le récapitulatif : les prix du serveur. Estompé pendant un recalcul, pour ne jamais afficher un total périmé. */}
            {preview ? (
              <div className={`space-y-3 transition-opacity lg:sticky lg:top-24 ${settled ? "" : "opacity-60"}`}>
                <CartSummary preview={preview}>
                  {!preview.canOrder ? (
                    <p role="alert" className="text-sm font-semibold text-red">
                      Corrigez les articles signalés pour commander.
                    </p>
                  ) : null}
                  <button
                    type="button"
                    className="btn btn-primary w-full"
                    disabled={!settled || !preview.canOrder}
                    onClick={() => router.push("/commande")}
                  >
                    Commander
                  </button>
                  <Link href="/boutique" className="btn btn-secondary w-full">
                    Continuer mes achats
                  </Link>
                  <button
                    type="button"
                    className="w-full text-center text-xs font-semibold text-ink-muted underline hover:text-red"
                    onClick={() => dispatch(clearCart())}
                  >
                    Vider le panier
                  </button>
                </CartSummary>
              </div>
            ) : (
              <aside className="card neon-deco flex items-center justify-between gap-3 p-5 lg:sticky lg:top-24" aria-label="Total">
                <span className="font-semibold">Total</span>
                <Spinner label="Calcul du total…" className="size-6" />
                {/* Render endormi : la première réponse peut prendre jusqu'à une minute. */}
                <p className="basis-full text-xs text-ink-muted">Les prix sont vérifiés auprès du magasin, un instant…</p>
              </aside>
            )}
          </div>
        ) : null}
      </div>
    </NeonStage>
  );
}

// Une ligne : la description (gardée ou fraîche), puis le prix quand le serveur l'a donné. Une ligne ajoutée à l'instant,
// sans description encore, montre un bloc gris le temps de la première réponse.
function CartLineCard({ line }: { line: WindowLine }) {
  const dispatch = useAppDispatch();
  const { snapshot, gifts } = line;
  const options = snapshot ? formatOptions(snapshot.options) : "";
  const warranty = snapshot ? warrantyLabel(snapshot.warrantyMonths) : null;
  // Avant la réponse du serveur, on ne connaît pas le stock : le « + » reste permis jusqu'à 10, et le serveur ramène la
  // quantité au stock réel à sa réponse (ligne signalée).
  const max = line.maxQuantity ?? MAX_PER_LINE;
  const name = snapshot?.name ?? "Article";
  // Sans la référence : celle de l'appareil n'est attribuée qu'à la commande (27/12).
  const facts = reportRows(snapshot?.conditionReport ?? null).filter((row) => row.label !== "Réf.");
  const price =
    line.lineTotal !== null ? formatPrice(line.lineTotal) : <Spinner label={`Prix de ${name} en cours de calcul`} className="size-5" />;
  return (
    <li className="card neon-deco space-y-3 p-4 sm:p-5">
      <div className="flex items-start gap-4">
        <div className="relative size-24 shrink-0 overflow-hidden rounded-xl bg-surface-2 sm:size-28">
          {snapshot ? <ProductImage src={snapshot.image} alt="" sizes="112px" /> : null}
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          {snapshot ? (
            <>
              <p className="font-display text-lg leading-tight font-bold">{snapshot.name}</p>
              <p className="text-sm text-ink-muted">
                {CONDITION_LABELS[snapshot.condition]}
                {options ? `, ${options}` : ""}
              </p>
              {warranty ? <p className="text-xs font-semibold text-blue-ink">{warranty}</p> : null}
            </>
          ) : (
            <p aria-hidden="true" className="h-6 w-44 animate-pulse rounded bg-surface-2" />
          )}
          {line.problem ? (
            <p role="alert" className="text-sm font-semibold text-red">
              {line.problem}
            </p>
          ) : null}
          {/* Sur téléphone, le prix passe sous la description : à droite il écraserait sa colonne. */}
          <p className="pt-1 font-display text-lg font-bold whitespace-nowrap tabular-nums sm:hidden">{price}</p>
        </div>
        <p className="hidden font-display text-lg font-bold whitespace-nowrap tabular-nums sm:block">{price}</p>
      </div>
      {/* La fiche d'état d'une occasion, sur toute la largeur et une information par ligne (10/12, « mieux organisé »). */}
      {facts.length ? (
        <dl aria-label={`État : ${name}`} className="divide-y divide-line rounded-xl border border-line bg-surface-2 px-3 text-sm">
          {facts.map((fact) => (
            <div key={fact.label} className="flex justify-between gap-4 py-1.5">
              <dt className="shrink-0 text-ink-muted">{fact.label}</dt>
              <dd className="min-w-0 text-right font-semibold break-words">{fact.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
        {/* Une affaire peut avoir plusieurs exemplaires identiques (arrivage) : même « − + » qu'un neuf. */}
        <QuantityStepper
          value={line.quantity}
          max={max}
          label={`Quantité de ${name}`}
          onChange={(next) => dispatch(setQuantity({ reference: line.reference, quantity: next, max }))}
        />
        <button type="button" className="text-sm text-red underline" onClick={() => dispatch(removeItem(line.reference))}>
          Retirer
        </button>
      </div>
      {gifts.map((gift) => (
        <p key={gift.reference} className="text-sm text-ink-muted">
          Offert : {gift.name}
          {gift.quantity > 1 ? ` × ${gift.quantity}` : ""}
        </p>
      ))}
    </li>
  );
}
