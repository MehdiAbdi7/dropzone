"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import Field from "@/components/ui/Field";
import { StoreIcon, TruckIcon } from "@/components/ui/icons";
import { clearCart, setFulfillment } from "@/features/cart/cartSlice";
import CartSummary from "@/features/cart/CartSummary";
import { WILAYAS } from "@/config/wilayas";
import { algiersDate, describePickupDay, pickupDays, pickupSlots } from "@/lib/algiersTime";
import { errorMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { useHydrated } from "@/lib/useHydrated";
import { useNow } from "@/lib/useNow";
import type { User } from "@/types/api";
import { useCartPreview } from "@/features/cart/useCartPreview";
import { checkoutBody } from "./checkoutBody";
import CheckoutDock from "./CheckoutDock";
import { CheckoutBlock, ChoiceTile } from "./CheckoutLayout";
import CheckoutRecap from "./CheckoutRecap";
import { useCreateOrderMutation, useOnlineOrdersQuery, useReservationOfferQuery, useStoreHoursQuery } from "./ordersApi";
import { saveLastOrder } from "./lastOrder";

// Les mêmes règles que le serveur (createOrderSchema), pour prévenir avant l'envoi.
// Le serveur revérifie tout : le front ne fait que rendre l'erreur plus rapide.
// Depuis le 14/11, le client choisit la livraison ou la réservation au magasin : l'adresse n'est
// exigée que pour une livraison, le créneau que pour un retrait.
const schema = z
  .object({
    fullName: z.string().trim().min(3, { error: "Votre nom et prénom (3 caractères au minimum)" }),
    phone: z
      .string()
      .transform((value) => value.replace(/[\s.-]/g, ""))
      .pipe(z.string().regex(/^0[2-7]\d{8}$/, { error: "10 chiffres, par exemple 0555 12 34 56" })),
    fulfillment: z.enum(["delivery", "pickup"]),
    wilaya: z.string(),
    commune: z.string().trim(),
    address: z.string().trim(),
    reservationMode: z.enum(["two_days", "unlimited"]),
    pickupDate: z.string(),
    pickupTime: z.string(),
    note: z.string().trim().max(500).optional(),
    acceptTerms: z.boolean().refine((value) => value, { error: "Acceptez les conditions générales pour commander" }),
    acceptLimitations: z.boolean(),
  })
  .superRefine((values, ctx) => {
    const issue = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    if (values.fulfillment === "delivery") {
      if (!values.wilaya) issue("wilaya", "Choisissez votre wilaya");
      if (values.commune.length < 2) issue("commune", "Votre commune");
      if (values.address.length < 5) issue("address", "L'adresse de livraison (rue, numéro, repère)");
    } else if (values.reservationMode === "unlimited") {
      // Sans date : l'avance BaridiMob tient lieu de réservation.
    } else if (!values.pickupDate) {
      issue("pickupDate", "Choisissez le jour où vous passerez");
    } else if (!values.pickupTime) {
      issue("pickupTime", "Choisissez l'heure à laquelle vous passerez");
    }
  });
type Values = z.input<typeof schema>;

export default function CheckoutForm({ user }: { user: User | null }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { items, hydrated: loaded } = useAppSelector((state) => state.cart);
  const hydrated = useHydrated() && loaded;
  const [createOrder, { isLoading, error }] = useCreateOrderMutation();
  const { data: hours } = useStoreHoursQuery();
  const { data: offer } = useReservationOfferQuery();
  const unlimitedAdvance = offer?.unlimitedAdvance ?? null;
  // La pause des commandes (09/12) : relue chaque minute, pour qu'une page restée ouverte le sache. Le serveur la refuse de toute façon.
  const { data: online } = useOnlineOrdersQuery(undefined, { pollingInterval: 60_000 });
  const paused = online?.paused === true;
  const now = useNow();
  const validation = useRef<HTMLElement>(null);

  // Loi 18-05, art. 12 : aucune case cochée d'avance, aucune wilaya choisie d'avance.
  // Un client connecté retrouve seulement ses propres informations.
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    control,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: user ? `${user.firstName} ${user.lastName}` : "",
      phone: user?.phone ?? "",
      fulfillment: "delivery",
      wilaya: user?.addressWilaya ?? "",
      commune: user?.addressCommune ?? "",
      address: user?.addressLine ?? "",
      reservationMode: "two_days",
      pickupDate: "",
      pickupTime: "",
      note: "",
      acceptTerms: false,
      acceptLimitations: false,
    },
  });
  const fulfillment = useWatch({ control, name: "fulfillment" });
  const chosenDate = useWatch({ control, name: "pickupDate" });
  // La réservation illimitée n'est choisie que si le magasin la propose (avance et numéro réglés).
  const chosenMode = useWatch({ control, name: "reservationMode" });
  const unlimited = fulfillment === "pickup" && chosenMode === "unlimited" && unlimitedAdvance !== null;

  // `request` : référence et quantités seulement (les descriptions gardées ne partent pas au serveur).
  // L'aperçu suit le mode de réception : un retrait n'a pas de frais de livraison.
  const { data: preview, refetch, request } = useCartPreview({ skip: !hydrated, fulfillment });

  // La fenêtre du panier, ouverte depuis cette page, calcule dans le même mode que le formulaire ;
  // en quittant la page, elle revient en livraison.
  useEffect(() => {
    dispatch(setFulfillment(fulfillment));
    return () => {
      dispatch(setFulfillment("delivery"));
    };
  }, [dispatch, fulfillment]);

  // Toujours deux jours proposés, nommés (« Samedi », « Dimanche ») : la nuit, après la fermeture,
  // ce sont demain et après-demain, pour qu'on puisse réserver une affaire vue le soir.
  const today = algiersDate(now);
  const days = hours ? pickupDays(hours, now) : [];
  const daySlots = hours && chosenDate ? pickupSlots(hours, chosenDate, now) : [];

  // Le jour choisi n'est plus proposé (rien de choisi encore, ou le magasin vient de fermer et la
  // liste a glissé d'un jour) : on prend le premier jour proposé.
  const daysKey = days.join(",");
  useEffect(() => {
    if (days.length > 0 && !days.includes(chosenDate)) setValue("pickupDate", days[0]);
    // `days` est recalculé à chaque rendu : sa clé texte évite de relancer l'effet pour rien.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [daysKey, chosenDate, setValue]);
  // Changer de jour efface l'heure choisie : elle n'existe peut-être pas l'autre jour.
  useEffect(() => {
    setValue("pickupTime", "");
  }, [chosenDate, setValue]);

  if (!hydrated) {
    return <p className="text-ink-muted">Chargement du panier…</p>;
  }
  if (items.length === 0) {
    return (
      <div className="card neon-deco space-y-4 p-8 text-center">
        <p className="text-lg font-semibold">Votre panier est vide.</p>
        <Link href="/boutique" className="btn btn-primary">
          Aller à la Boutique
        </Link>
      </div>
    );
  }
  if (!preview) {
    return <p className="text-ink-muted">Calcul du récapitulatif…</p>;
  }
  if (!preview.canOrder) {
    return (
      <div role="alert" className="card space-y-4 p-6">
        <p>Votre panier contient un article indisponible ou une quantité trop grande.</p>
        <Link href="/panier" className="btn btn-primary">
          Corriger le panier
        </Link>
      </div>
    );
  }

  const needsLimitations = preview.limitations.length > 0;

  async function onSubmit(values: Values) {
    if (needsLimitations && !values.acceptLimitations) {
      setError("acceptLimitations", { message: "Acceptez les limitations pour commander ces appareils" });
      return;
    }
    // Le créneau a pu passer depuis l'affichage (le formulaire est resté ouvert) : le serveur le
    // refuserait, on prévient tout de suite.
    if (values.fulfillment === "pickup" && !unlimited && !daySlots.includes(values.pickupTime)) {
      setError("pickupTime", { message: "Ce créneau n'est plus disponible, choisissez-en un autre" });
      return;
    }
    const parsed = schema.parse(values);
    try {
      const order = await createOrder(
        checkoutBody(parsed.fulfillment, { ...parsed, reservationMode: unlimited ? "unlimited" : "two_days" }, { items: request, cartHash: preview!.cartHash }),
      ).unwrap();
      try {
        sessionStorage.setItem("dropzone-last-order", JSON.stringify(order));
      } catch {
        // Sans stockage, la confirmation affiche quand même le numéro (dans l'URL).
      }
      saveLastOrder(order.reference, order.phone);
      dispatch(clearCart());
      router.push(`/commande/confirmation?numero=${order.reference}`);
    } catch {
      // Le panier a changé (prix, stock, cadeau) : on recalcule le récapitulatif.
      refetch();
    }
  }

  const fieldProps = (name: keyof Values) => ({
    id: name,
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
  });

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start lg:gap-8"
    >
      {/* Sur téléphone : le résumé replié, les trois blocs, puis le total. `order` les range ; sur ordinateur, les blocs
          sont à gauche et le récapitulatif avec le total restent collés à droite. */}
      <div className="order-2 min-w-0 space-y-4 lg:order-none lg:space-y-6">
        <CheckoutBlock number={1} id="reception" title="Réception">
          <fieldset>
            <legend className="mb-3 text-sm text-ink-muted">Comment recevoir votre commande ?</legend>
            <div className="grid grid-cols-2 gap-3">
              <ChoiceTile checked={fulfillment === "delivery"} title="Livraison" text="Payée à la réception." icon={<TruckIcon size={24} />}>
                <input type="radio" value="delivery" {...register("fulfillment")} />
              </ChoiceTile>
              <ChoiceTile
                checked={fulfillment === "pickup"}
                title="Réservation au magasin"
                text="Sans frais, payé au magasin."
                icon={<StoreIcon size={24} />}
              >
                <input type="radio" value="pickup" {...register("fulfillment")} />
              </ChoiceTile>
            </div>
          </fieldset>
        </CheckoutBlock>

        <CheckoutBlock number={2} id="contact" title="Vos coordonnées">
          <Field id="fullName" label="Nom et prénom" error={errors.fullName?.message}>
            <input {...register("fullName")} {...fieldProps("fullName")} className="input" autoComplete="name" />
          </Field>
          <Field
            id="phone"
            label="Téléphone"
            error={errors.phone?.message}
            hint={fulfillment === "delivery" ? "Le magasin vous appelle pour confirmer." : "Pour vous prévenir si besoin."}
          >
            <input {...register("phone")} {...fieldProps("phone")} className="input" type="tel" autoComplete="tel" inputMode="tel" />
          </Field>

          {fulfillment === "delivery" ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="wilaya" label="Wilaya" error={errors.wilaya?.message}>
                  <select {...register("wilaya")} {...fieldProps("wilaya")} className="input">
                    <option value="">Choisir…</option>
                    {WILAYAS.map((wilaya, index) => (
                      <option key={wilaya} value={wilaya}>
                        {String(index + 1).padStart(2, "0")} {wilaya}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field id="commune" label="Commune" error={errors.commune?.message}>
                  <input {...register("commune")} {...fieldProps("commune")} className="input" autoComplete="address-level2" />
                </Field>
              </div>
              <Field id="address" label="Adresse" error={errors.address?.message}>
                <input {...register("address")} {...fieldProps("address")} className="input" autoComplete="street-address" />
              </Field>
            </>
          ) : (
            <div className="space-y-4">
              {/* Deux façons de réserver (18/11) : deux jours sans avance, ou illimitée contre une avance
                  BaridiMob dont le magasin règle le montant. Le choix n'apparaît que si l'offre est réglée. */}
              {unlimitedAdvance !== null ? (
                <fieldset>
                  <legend className="mb-2 text-sm font-semibold">Comment réserver ?</legend>
                  <div className="grid grid-cols-2 gap-3">
                    <ChoiceTile checked={!unlimited} title="Réservation de 2 jours" text="Sans avance : vous passez le jour choisi.">
                      <input type="radio" value="two_days" {...register("reservationMode")} />
                    </ChoiceTile>
                    <ChoiceTile
                      checked={unlimited}
                      title="Réservation illimitée"
                      text={`Avance BaridiMob de ${formatPrice(unlimitedAdvance)}, sans date limite.`}
                    >
                      <input type="radio" value="unlimited" {...register("reservationMode")} />
                    </ChoiceTile>
                  </div>
                </fieldset>
              ) : null}
              {unlimited ? (
                <div className="space-y-2 rounded-lg border border-line bg-surface-2 p-3 text-sm">
                  <p className="font-semibold">Comment ça se passe</p>
                  <ol className="list-decimal space-y-1 pl-5">
                    <li>Vous confirmez votre commande. L&apos;appareil est gardé pour vous, sans date limite.</li>
                    <li>Le magasin vous appelle pour confirmer.</li>
                    <li>
                      Vous recevez le numéro BaridiMob dans le suivi de votre commande, et vous envoyez l&apos;avance de{" "}
                      <strong>{formatPrice(unlimitedAdvance ?? 0)}</strong>.
                    </li>
                    <li>Dès que le magasin la reçoit, votre réservation est confirmée. Vous payez le reste en venant chercher l&apos;appareil.</li>
                  </ol>
                </div>
              ) : !hours ? (
                <p className="text-sm text-ink-muted">Chargement des horaires du magasin…</p>
              ) : days.length === 0 ? (
                <p className="text-sm text-ink-muted">La réservation au magasin n&apos;est pas disponible pour le moment.</p>
              ) : (
                <>
                  <fieldset>
                    <legend className="mb-2 text-sm font-semibold">Quel jour passez-vous ?</legend>
                    <div className="grid grid-cols-2 gap-3">
                      {days.map((day) => {
                        const label = describePickupDay(day, today);
                        return (
                          <ChoiceTile
                            key={day}
                            checked={chosenDate === day}
                            title={label.weekday}
                            text={label.relative ? `${label.relative} · ${label.date}` : label.date}
                          >
                            <input type="radio" value={day} {...register("pickupDate")} />
                          </ChoiceTile>
                        );
                      })}
                    </div>
                  </fieldset>
                  <Field id="pickupTime" label="À quelle heure ?" error={errors.pickupTime?.message}>
                    <select {...register("pickupTime")} {...fieldProps("pickupTime")} className="input">
                      <option value="">Choisir…</option>
                      {daySlots.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot.replace(":", "h")}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <p className="rounded-lg border border-line bg-surface-2 p-3 text-sm">
                    Votre appareil est réservé jusqu&apos;à la fermeture du magasin le jour choisi. Vous le payez au magasin.
                  </p>
                </>
              )}
            </div>
          )}
        </CheckoutBlock>

        <CheckoutBlock number={3} id="validation" title="Validation" ref={validation}>
          <Field
            id="note"
            label={fulfillment === "delivery" ? "Remarque pour le livreur (facultatif)" : "Remarque pour le magasin (facultatif)"}
            error={errors.note?.message}
          >
            <textarea {...register("note")} id="note" className="input min-h-20" rows={3} />
          </Field>

          {needsLimitations ? (
            <section aria-labelledby="limits" className="space-y-3 rounded-lg border border-red bg-red-soft p-4">
              <h2 id="limits" className="text-lg text-red">
                Limitations des occasions
              </h2>
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {preview.limitations.map((item) => (
                  <li key={item.reference}>
                    <strong>{item.name}</strong> : {item.limitations.join(", ")}
                  </li>
                ))}
              </ul>
              <label className="flex items-start gap-3 text-sm font-semibold">
                <input type="checkbox" {...register("acceptLimitations")} className="mt-1 size-5 accent-[var(--red)]" />
                J&apos;ai compris les limitations des occasions de ma commande.
              </label>
              {errors.acceptLimitations ? <p className="field-error">{errors.acceptLimitations.message}</p> : null}
            </section>
          ) : null}
        </CheckoutBlock>
      </div>

      <div className="contents lg:sticky lg:top-22 lg:block lg:space-y-4">
        <CheckoutRecap preview={preview} />

        <div className="order-3 lg:order-none">
          <CartSummary preview={preview} fulfillment={fulfillment}>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" {...register("acceptTerms")} className="mt-1 size-5 accent-[var(--blue)]" />
              <span>
                J&apos;ai lu et j&apos;accepte les{" "}
                <Link href="/conditions-generales-de-vente" target="_blank" className="text-blue-ink underline">
                  conditions générales de vente
                </Link>
                .
              </span>
            </label>
            {errors.acceptTerms ? <p className="field-error">{errors.acceptTerms.message}</p> : null}
            {error ? (
              <p role="alert" className="field-error">
                {errorMessage(error)}
              </p>
            ) : null}
            {paused ? (
              <p role="status" className="field-error">
                Les commandes en ligne sont suspendues pour le moment (problème de connexion du magasin). Réessayez dans quelques
                instants ou appelez le magasin.
              </p>
            ) : null}
            <button type="submit" className="btn btn-primary w-full" disabled={isLoading || paused}>
              {isLoading ? "Envoi…" : fulfillment === "delivery" ? "Confirmer la commande" : "Réserver mon appareil"}
            </button>
          </CartSummary>
        </div>
      </div>

      <CheckoutDock total={preview.total} target={validation} />
    </form>
  );
}
