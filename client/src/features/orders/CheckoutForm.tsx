"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import Field from "@/components/ui/Field";
import { CallIcon, GlobeIcon, HomeIcon, MailIcon, PackageIcon, RouteIcon, StoreIcon, TruckIcon, UserIcon } from "@/components/ui/icons";
import { clearCart, setFulfillment } from "@/features/cart/cartSlice";
import CartSummary from "@/features/cart/CartSummary";
import { WILAYAS } from "@/config/wilayas";
import { errorMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { useHydrated } from "@/lib/useHydrated";
import type { User } from "@/types/api";
import { useCartPreview } from "@/features/cart/useCartPreview";
import { checkoutBody } from "./checkoutBody";
import CheckoutDock from "./CheckoutDock";
import { CheckoutPart, ChoiceTile, WithIcon } from "./CheckoutLayout";
import CheckoutRecap from "./CheckoutRecap";
import { useCreateOrderMutation, useOnlineOrdersQuery, useReservationOfferQuery } from "./ordersApi";
import { saveLastOrder } from "./lastOrder";

// Les mêmes règles que le serveur (createOrderSchema), pour prévenir avant l'envoi.
// Le serveur revérifie tout : le front ne fait que rendre l'erreur plus rapide.
// Depuis le 14/11, le client choisit la livraison ou la réservation au magasin : l'adresse n'est
// exigée que pour une livraison.
const schema = z
  .object({
    firstName: z.string().trim().min(2, { error: "Votre prénom (2 caractères au minimum)" }),
    lastName: z.string().trim().min(2, { error: "Votre nom (2 caractères au minimum)" }),
    phone: z
      .string()
      .transform((value) => value.replace(/[\s.-]/g, ""))
      .pipe(z.string().regex(/^0[2-7]\d{8}$/, { error: "10 chiffres, par exemple 0555 12 34 56" })),
    // Vide, c'est « pas d'email » : la commande passe sans.
    email: z.string().trim().pipe(z.union([z.literal(""), z.email({ error: "Cette adresse email n'est pas complète" })])),
    fulfillment: z.enum(["delivery", "pickup"]),
    wilaya: z.string(),
    commune: z.string().trim(),
    address: z.string().trim(),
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
    }
  });
type Values = z.input<typeof schema>;

export default function CheckoutForm({ user }: { user: User | null }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { items, hydrated: loaded } = useAppSelector((state) => state.cart);
  const hydrated = useHydrated() && loaded;
  const [createOrder, { isLoading, error }] = useCreateOrderMutation();
  const { data: offer } = useReservationOfferQuery();
  const unlimitedAdvance = offer?.unlimitedAdvance ?? null;
  // La pause des commandes (09/12) : relue chaque minute, pour qu'une page restée ouverte le sache. Le serveur la refuse de toute façon.
  const { data: online } = useOnlineOrdersQuery(undefined, { pollingInterval: 60_000 });
  const paused = online?.paused === true;
  const validation = useRef<HTMLDivElement>(null);
  // La remarque est rare : son champ ne prend la place que si le client la demande.
  const [noteOpen, setNoteOpen] = useState(false);

  // Loi 18-05, art. 12 : aucune case cochée d'avance, aucune wilaya choisie d'avance.
  // Un client connecté retrouve seulement ses propres informations.
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      firstName: user?.firstName ?? "",
      lastName: user?.lastName ?? "",
      phone: user?.phone ?? "",
      email: user?.email ?? "",
      fulfillment: "delivery",
      wilaya: user?.addressWilaya ?? "",
      commune: user?.addressCommune ?? "",
      address: user?.addressLine ?? "",
      note: "",
      acceptTerms: false,
      acceptLimitations: false,
    },
  });
  const fulfillment = useWatch({ control, name: "fulfillment" });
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
    const parsed = schema.parse(values);
    try {
      const order = await createOrder(
        checkoutBody(parsed.fulfillment, parsed, { items: request, cartHash: preview!.cartHash }),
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
      className="checkout-form grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start lg:gap-5"
    >
      {/* Sur téléphone : le résumé replié, le formulaire, puis le total. `order` les range ; sur ordinateur, le formulaire
          est à gauche, le récapitulatif et le total dans un seul bloc à droite. */}
      <div className="glass-panel neon-deco order-2 min-w-0 divide-y divide-line p-4 lg:order-none lg:p-5">
        <CheckoutPart id="reception" title="Comment la recevoir ?" icon={<PackageIcon size={16} />}>
          <fieldset>
            <legend className="sr-only">Comment recevoir votre commande ?</legend>
            <div className="grid gap-2 min-[26rem]:grid-cols-2">
              <ChoiceTile checked={fulfillment === "delivery"} title="Livraison" text="Payée à la réception." icon={<TruckIcon size={22} />}>
                <input type="radio" value="delivery" {...register("fulfillment")} />
              </ChoiceTile>
              <ChoiceTile checked={fulfillment === "pickup"} title="Réservation" text="À récupérer au magasin après l'avance." icon={<StoreIcon size={22} />}>
                <input type="radio" value="pickup" {...register("fulfillment")} />
              </ChoiceTile>
            </div>
          </fieldset>
        </CheckoutPart>

        <CheckoutPart id="contact" title="Qui reçoit ?" icon={<UserIcon size={16} />}>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] items-start gap-2.5">
            <Field id="firstName" label="Prénom" error={errors.firstName?.message}>
              <WithIcon icon={<UserIcon size={18} />}>
                <input {...register("firstName")} {...fieldProps("firstName")} className="input" autoComplete="given-name" placeholder="Amine" />
              </WithIcon>
            </Field>
            <Field id="lastName" label="Nom" error={errors.lastName?.message}>
              <WithIcon icon={<UserIcon size={18} />}>
                <input {...register("lastName")} {...fieldProps("lastName")} className="input" autoComplete="family-name" placeholder="Benali" />
              </WithIcon>
            </Field>
            <Field id="phone" label="Téléphone" error={errors.phone?.message}>
              <WithIcon icon={<CallIcon size={18} />}>
                <input {...register("phone")} {...fieldProps("phone")} className="input" type="tel" autoComplete="tel" inputMode="tel" placeholder="0555 12 34 56" />
              </WithIcon>
            </Field>
          </div>
          <p className="field-hint">Le magasin vous appelle pour confirmer.</p>
          <Field id="email" label="Email (facultatif)" error={errors.email?.message} hint="Si vous le remplissez, vous recevez un email avec votre commande et un bouton pour la suivre.">
            <WithIcon icon={<MailIcon size={18} />}>
              <input {...register("email")} {...fieldProps("email")} className="input" type="email" autoComplete="email" inputMode="email" placeholder="amine@exemple.com" />
            </WithIcon>
          </Field>
        </CheckoutPart>

        <CheckoutPart
          id="destination"
          title={fulfillment === "delivery" ? "Où livrer ?" : "La réservation"}
          icon={fulfillment === "delivery" ? <TruckIcon size={16} /> : <StoreIcon size={16} />}
        >
          {fulfillment === "delivery" ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="wilaya" label="Wilaya" error={errors.wilaya?.message}>
                  <WithIcon icon={<GlobeIcon size={18} />}>
                    <select {...register("wilaya")} {...fieldProps("wilaya")} className="input">
                      <option value="">Choisir…</option>
                      {WILAYAS.map((wilaya, index) => (
                        <option key={wilaya} value={wilaya}>
                          {String(index + 1).padStart(2, "0")} {wilaya}
                        </option>
                      ))}
                    </select>
                  </WithIcon>
                </Field>
                <Field id="commune" label="Commune" error={errors.commune?.message}>
                  <WithIcon icon={<RouteIcon size={18} />}>
                    <input {...register("commune")} {...fieldProps("commune")} className="input" autoComplete="address-level2" placeholder="Kouba" />
                  </WithIcon>
                </Field>
              </div>
              <Field id="address" label="Adresse" error={errors.address?.message}>
                <WithIcon icon={<HomeIcon size={18} />}>
                  <input {...register("address")} {...fieldProps("address")} className="input" autoComplete="street-address" placeholder="Rue, numéro, bâtiment, repère" />
                </WithIcon>
              </Field>
            </>
          ) : unlimitedAdvance === null ? (
            <p role="alert" className="field-error">
              La réservation au magasin n&apos;est pas disponible pour le moment. Choisissez la livraison ou appelez le magasin.
            </p>
          ) : (
            // La réservation (20/12) : une seule façon, avec une avance. Les numéros ne sont donnés qu'après l'appel.
            <div className="space-y-1 rounded-lg border border-blue-ink bg-blue-soft p-3 text-sm">
              <p className="font-display text-base font-bold">
                Avance à verser pour valider : {formatPrice(Math.min(unlimitedAdvance, preview.total))}
              </p>
              <p>
                Le magasin vous appelle, puis les numéros BaridiMob et CCP apparaissent sur la page de suivi de votre commande.{" "}
                <strong>Vous avez 1 jour</strong> pour verser l&apos;avance et envoyer la photo du reçu, sinon l&apos;appareil est remis en
                vente. Le reste se paie en venant chercher l&apos;appareil.
              </p>
            </div>
          )}

          {noteOpen || errors.note ? (
            <Field
              id="note"
              label={fulfillment === "delivery" ? "Remarque pour le livreur (facultatif)" : "Remarque pour le magasin (facultatif)"}
              error={errors.note?.message}
            >
              <textarea {...register("note")} id="note" className="input min-h-16" rows={2} placeholder="Par exemple : appelez-moi après 17 h" autoFocus />
            </Field>
          ) : (
            <button type="button" className="min-h-9 text-sm font-semibold text-blue-ink" onClick={() => setNoteOpen(true)}>
              + Ajouter une remarque
            </button>
          )}
        </CheckoutPart>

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
      </div>

      <div className="checkout-side contents lg:sticky lg:top-22 lg:block lg:space-y-3">
        <CheckoutRecap preview={preview} />

        <div ref={validation} className="order-3 scroll-mt-20 lg:order-none">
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
            <button type="submit" className="btn btn-primary w-full" disabled={isLoading || paused || (fulfillment === "pickup" && unlimitedAdvance === null)}>
              {isLoading ? "Envoi…" : fulfillment === "delivery" ? "Confirmer la commande" : "Réserver mon appareil"}
            </button>
          </CartSummary>
        </div>
      </div>

      <CheckoutDock total={preview.total} target={validation} />
    </form>
  );
}
