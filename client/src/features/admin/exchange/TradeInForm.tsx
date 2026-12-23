"use client";

import { useIsOwner } from "@/features/admin/AdminRoleContext";
import { useState } from "react";
import Field from "@/components/ui/Field";
import { OPTION_FIELDS } from "@/config/catalog";
import { formatPrice } from "@/lib/format";
import type { ProductKind } from "@/types/api";
import { useModelsQuery, type DeviceModel } from "@/features/admin/api/catalogApi";
import { useChoicesQuery } from "@/features/admin/api/choicesApi";
import { CostInput } from "@/features/admin/costs/CostGuard";
import { ChoosePhone } from "@/features/admin/counter/PhoneTile";
import EditDialog from "@/features/admin/products/EditDialog";
import Step from "@/features/admin/Step";
import ChoicePicker from "@/features/admin/products/ChoicePicker";
import ConditionSheet from "@/features/admin/products/ConditionSheet";
import PickFromCatalogue from "@/features/admin/sales/PickFromCatalogue";
import { SectionHeading } from "@/features/admin/products/FormParts";
import { invalidWarranty, missingBox, missingPartOrigins, type VariantDraft } from "@/features/admin/products/productDraft";
import ChosenDevice from "./ChosenDevice";
import { emptyTradeIn, tradeInPrice, type TradeInDraft } from "./exchange";

// Ce que le client peut rendre : des appareils (pas d'accessoire, pas de montre).
const KINDS: ProductKind[] = ["phone", "tablet", "laptop"];

// Ce que le client donne (lot 5) : son téléphone. Le modèle est celui de NOTRE catalogue (obligatoire :
// l'affaire sera mise en vente sous lui), sa couleur, ses options, la fiche d'état complète d'une affaire,
// et le prix de reprise, SAISI À LA MAIN : c'est le magasin qui décide ce qu'il donne pour ce téléphone.
// `editing` (18/11) : on modifie une reprise déjà enregistrée, avant sa mise en vente. Le modèle et le prix de reprise
// ne changent plus (ils sont affichés), et une section « Remise en état » dit ce que la batterie neuve ou l'écran a
// coûté : ces frais s'ajoutent au prix d'achat de l'affaire.
// `noPrice` (étape 6) : l'appareil en panne d'un remplacement sous garantie n'a pas de prix de reprise (0 DA, fixé par le
// serveur) : la section du prix disparaît et les suivantes se renumérotent.
export default function TradeInForm({
  draft,
  onChange,
  editing = false,
  noPrice = false,
  idPrefix = "tradein",
  tiles = false,
}: {
  draft: TradeInDraft;
  onChange: (draft: TradeInDraft) => void;
  editing?: boolean;
  noPrice?: boolean;
  // Plusieurs téléphones dans la même fenêtre (30/11) : chacun a son préfixe, pour que les `id` des champs restent uniques.
  idPrefix?: string;
  // Au comptoir : des cases au lieu d'une longue fiche, pour que la fenêtre tienne sur un petit écran.
  tiles?: boolean;
}) {
  const [opened, setOpened] = useState<"device" | "options" | "price" | "condition" | null>(null);
  const close = () => setOpened(null);
  const { data: choiceData } = useChoicesQuery();
  const { variant, kind } = draft;
  const id = (name: string) => `${idPrefix}-${name}`;
  const owner = useIsOwner();
  const setVariant = (next: VariantDraft) => onChange({ ...draft, variant: next });
  const set = (patch: Partial<VariantDraft>) => setVariant({ ...variant, ...patch });
  const price = tradeInPrice(draft);
  const { data: models = [] } = useModelsQuery();

  // Un modèle d'une autre sorte repart d'une reprise vierge ; la couleur d'un autre modèle n'a plus de sens.
  function chooseModel(model: DeviceModel, color: string) {
    const base = model.kind === kind ? draft : emptyTradeIn(model.kind);
    onChange({
      ...base,
      model: { id: model.id, brand: model.brand, name: model.name, colors: model.colors },
      variant: { ...base.variant, options: { ...base.variant.options, Couleur: color } },
    });
  }

  // Les options de la sorte d'appareil (Stockage, RAM, SIM…) : la couleur est demandée avec l'appareil.
  const fields = OPTION_FIELDS[kind].filter((field) => field.group !== "color");
  const multipleOf = (group: string) => choiceData?.lists.find((list) => list.group === group)?.multiple;

  const deviceFields = (
    <>
      {/* En cases, le titre de la fenêtre le dit déjà. */}
      {tiles ? null : (
        <SectionHeading number="01" title="Son appareil" description="Un modèle de notre catalogue : l'occasion sera mise en vente sous lui." />
      )}
      {editing ? (
        <ChosenDevice draft={draft} />
      ) : (
        <PickFromCatalogue
          kinds={KINDS}
          onPick={(modelName, color, picked) => {
            const model = models.find((one) => one.kind === picked && one.name === modelName);
            if (model) chooseModel(model, color);
          }}
        >
          {(open) =>
            draft.model ? (
              <ChosenDevice draft={draft}>
                <button type="button" className="btn btn-secondary btn-small mt-2" onClick={open}>
                  Changer d&apos;appareil
                </button>
              </ChosenDevice>
            ) : (
              <ChoosePhone label="Chercher dans le catalogue" className="w-full" onClick={open} />
            )
          }
        </PickFromCatalogue>
      )}
      {draft.model ? (
        <ChoicePicker
          group="color"
          label="Couleur"
          {...(draft.model.colors.length ? { only: draft.model.colors } : {})}
          value={variant.options.Couleur ?? ""}
          onChange={(value) => set({ options: { ...variant.options, Couleur: value } })}
        />
      ) : null}
    </>
  );
  const optionFields = (
    <div className="grid gap-5 md:grid-cols-2">
      {fields.map((field) =>
        multipleOf(field.group) ? (
          <ChoicePicker
            key={field.key}
            group={field.group}
            label={field.key}
            multiple
            value={variant.options[field.key] ? variant.options[field.key].split(" · ") : []}
            onChange={(value) => set({ options: { ...variant.options, [field.key]: value.join(" · ") } })}
          />
        ) : (
          <ChoicePicker
            key={field.key}
            group={field.group}
            label={field.key}
            value={variant.options[field.key] ?? ""}
            onChange={(value) => set({ options: { ...variant.options, [field.key]: value } })}
          />
        ),
      )}
    </div>
  );
  // La remise en état est un coût : au Gérant seul (16/12).
  const repairSection = !owner ? null : (
    <section className="space-y-4 bg-blue-soft/30 p-4 sm:p-5">
      <SectionHeading
        number="02"
        title="Remise en état"
        description="Batterie neuve, écran changé… : ce que cela a coûté s'ajoute au prix d'achat de l'occasion."
      />
      <p className="text-sm">Repris à {formatPrice(price)} (ce prix ne change pas).</p>
      <Field id={id("repair")} label="Frais de remise en état (DA)" hint="Laissez vide s'il n'y en a pas.">
        {/* Un coût : caché sans le code des prix d'achat (27/11). Le prix de reprise, lui, est celui que le client entend. */}
        <CostInput
          id={id("repair")}
          className="input w-full sm:w-64"
          value={draft.repairCost}
          onChange={(repairCost) => onChange({ ...draft, repairCost })}
        />
      </Field>
    </section>
  );
  const priceSection = (
    <section className="space-y-4 bg-blue-soft/30 p-4 sm:p-5">
      <SectionHeading
        number="02"
        title="Prix de reprise"
        description="Saisi à la main : c'est le prix que le magasin donne au client pour son produit."
      />
      <Field id={id("price")} label="Prix de reprise (DA)" hint="Il devient le prix d'achat de l'occasion quand elle sera mise en vente.">
        <input
          id={id("price")}
          className="input w-full sm:w-64"
          inputMode="numeric"
          value={draft.price}
          onChange={(event) => onChange({ ...draft, price: event.target.value.replace(/\D/g, "") })}
        />
      </Field>
      {!Number.isNaN(price) ? <p className="text-sm font-semibold">{formatPrice(price)} pour son produit</p> : null}
    </section>
  );
  const warrantySection = (
    <section className="space-y-4 p-4 sm:p-5">
      <SectionHeading number={noPrice ? "02" : "03"} title="Garantie et origine" description="Ce que le magasin annoncera quand il revendra cette occasion." />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={id("warranty")} label="Garantie (1 à 36 mois)">
          <input
            id={id("warranty")}
            className="input"
            inputMode="numeric"
            value={variant.warrantyMonths}
            onChange={(event) => set({ warrantyMonths: event.target.value.replace(/\D/g, "").slice(0, 2) })}
          />
        </Field>
        <ChoicePicker group="origin" label="Origine (facultatif)" value={variant.origin} onChange={(origin) => set({ origin })} />
      </div>
    </section>
  );
  const conditionSection = <ConditionSheet variant={variant} number={noPrice ? "03" : "04"} idOf={id} set={set} onChange={setVariant} />;

  // Au comptoir (11/12) : quatre cases qui ouvrent chacune leur fenêtre, comme « Nouvelle réparation ».
  if (tiles) {
    const chosen = fields.map((field) => variant.options[field.key]).filter(Boolean);
    const warrantyDone = variant.warrantyMonths.trim() !== "" && !invalidWarranty(variant);
    return (
      <>
        <div className="grid gap-2 sm:grid-cols-2">
          <Step label="Son appareil" done={draft.model !== null && Boolean(variant.options.Couleur)} onClick={() => setOpened("device")}>
            {draft.model ? [`${draft.model.brand} ${draft.model.name}`, variant.options.Couleur].filter(Boolean).join(" · ") : "Modèle et couleur"}
          </Step>
          <Step label="Options" done={chosen.length > 0} onClick={() => setOpened("options")}>
            {chosen.join(" · ") || fields.map((field) => field.key).join(", ")}
          </Step>
          <Step label="Prix et garantie" done={!Number.isNaN(price) && warrantyDone} onClick={() => setOpened("price")}>
            {Number.isNaN(price) ? "Prix de reprise à saisir" : formatPrice(price)}
          </Step>
          <Step label="État" done={!missingBox(variant) && missingPartOrigins(variant).length === 0} onClick={() => setOpened("condition")}>
            Boîte, batterie, défauts, pièces
          </Step>
        </div>
        <EditDialog done="Terminé" open={opened === "device"} title="Son appareil" size="md" onClose={close}>
          <div className="space-y-4">{deviceFields}</div>
        </EditDialog>
        <EditDialog done="Terminé" open={opened === "options"} title="Options" onClose={close}>
          {optionFields}
        </EditDialog>
        <EditDialog done="Terminé" open={opened === "price"} title="Prix et garantie" size="md" onClose={close}>
          <div className="divide-y divide-line">
            {priceSection}
            {warrantySection}
          </div>
        </EditDialog>
        <EditDialog done="Terminé" open={opened === "condition"} title="État" onClose={close}>
          {/* La fiche d'état est longue : sur grand écran, ses blocs se mettent sur deux colonnes. */}
          <div className="lg:[&>section]:grid lg:[&>section]:grid-cols-2 lg:[&>section]:items-start lg:[&>section]:gap-4 lg:[&>section]:space-y-0 lg:[&>section]:!py-3 lg:[&>section>*:first-child]:col-span-2">
            {conditionSection}
          </div>
        </EditDialog>
      </>
    );
  }

  return (
    <fieldset className="overflow-hidden rounded-xl border border-line bg-surface">
      <legend className="sr-only">Le produit du client</legend>
      <div className="divide-y divide-line">
        <section className="space-y-4 p-4 sm:p-5">
          {deviceFields}
          {optionFields}
        </section>
        {noPrice ? null : editing ? repairSection : priceSection}
        {warrantySection}
        {conditionSection}
      </div>
    </fieldset>
  );
}
