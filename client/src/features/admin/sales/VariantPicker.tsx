"use client";

import ConditionBadge from "@/features/admin/ui/ConditionBadge";
import { useIsOwner } from "@/features/admin/AdminRoleContext";
import { useState, type ReactNode } from "react";
import DevicePhoto from "@/features/admin/ui/DevicePhoto";
import { PlusIcon } from "@/components/ui/icons";
import { useCategoriesQuery } from "@/features/admin/api/catalogApi";
import { useSearchVariantsQuery } from "@/features/admin/api/salesApi";
import { Cost } from "@/features/admin/costs/CostGuard";
import { formatOptions, formatPrice } from "@/lib/format";
import { useDebouncedValue } from "@/lib/useDebouncedValue";
import type { OnTicket, VariantHit } from "./ticket";
import VariantDetailDialog from "./VariantDetailDialog";
import ColorTag from "../ColorTag";

// Les produits en stock, en cartes (16/11, refait le 23/12). `text` : ce que le vendeur a tapé dans le champ du haut
// (ShopPicker) ; tous les mots doivent se retrouver, dans n'importe quel ordre, dans le nom, la marque, la catégorie, les
// options ou la référence. Sans mot, tout ce qui se vend. N'offre que ce qui est publié et en stock.
const PAGE = 24;
const MAX = 200;

type ConditionFilter = "new" | "refurbished" | undefined;
const CONDITION_FILTERS: { value: ConditionFilter; label: string }[] = [
  { value: undefined, label: "Tous les états" },
  { value: "new", label: "Neuf" },
  { value: "refurbished", label: "Occasion" },
];

export type CardActions = {
  // Absent en consultation (04/12) : on cherche et on lit, sans rien ajouter.
  onPick?: (hit: VariantHit) => void;
  // Retirer un exemplaire du ticket, depuis la carte (le « − »).
  onRemove?: (hit: VariantHit) => void;
  // Ce qui est déjà dans le ticket, par référence : chaque carte l'affiche (le clic ne doit pas passer inaperçu).
  quantities?: Record<string, OnTicket>;
  // Les références qu'on ne peut pas (re)choisir ici : leur bouton est grisé avec la raison.
  disabledReferences?: string[];
};

export default function VariantPicker({
  text = "",
  initialCategory,
  type,
  ...actions
}: CardActions & {
  text?: string;
  // Une catégorie déjà choisie (les accessoires, dans le parcours).
  initialCategory?: string;
  // Un type d'accessoires déjà choisi (« Coques ») : la liste s'y tient, sans filtres à redemander.
  type?: string;
}) {
  const [category, setCategory] = useState<string | undefined>(initialCategory);
  const [condition, setCondition] = useState<ConditionFilter>(undefined);
  const [limit, setLimit] = useState(PAGE);
  // La recherche attend une pause dans la saisie : chaque touche relancerait la requête.
  const q = useDebouncedValue(text);
  const { data: categories } = useCategoriesQuery();
  const { data, isFetching, isError } = useSearchVariantsQuery({ q, category, type, condition, limit });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {/* Dans un type d'accessoires, la catégorie est connue. */}
        {text && !type ? (
          <div role="group" aria-label="Catégorie" className="segmented">
            <Choice selected={category === undefined} onClick={() => setCategory(undefined)}>
              Tout
            </Choice>
            {categories?.map((item) => (
              <Choice key={item.slug} selected={category === item.slug} onClick={() => setCategory(item.slug)}>
                {item.name}
              </Choice>
            ))}
          </div>
        ) : null}
        {type ? null : (
          <div role="group" aria-label="État" className="segmented">
            {CONDITION_FILTERS.map((item) => (
              <Choice key={item.label} selected={condition === item.value} onClick={() => setCondition(item.value)}>
                {item.label}
              </Choice>
            ))}
          </div>
        )}
      </div>

      <div aria-live="polite" aria-busy={isFetching} className="space-y-3">
        {isError ? (
          <p role="alert" className="field-error">
            La recherche ne répond pas, réessayez.
          </p>
        ) : data && data.hits.length === 0 && !isFetching ? (
          <p className="rounded-2xl border border-dashed border-line p-6 text-center text-sm text-ink-muted">Aucun produit en stock pour cette recherche.</p>
        ) : data ? (
          <p className="text-sm text-ink-muted">
            {data.hits.length < data.total ? `${data.hits.length} affichés sur ${data.total}` : `${data.total} ${data.total > 1 ? "produits" : "produit"} en stock`}
          </p>
        ) : null}
        <VariantGrid hits={data?.hits ?? []} busy={isFetching} {...actions} />
        {data && data.hits.length < data.total ? (
          limit < MAX ? (
            <button type="button" className="btn btn-secondary w-full" disabled={isFetching} onClick={() => setLimit((current) => Math.min(current + PAGE, MAX))}>
              Afficher plus
            </button>
          ) : (
            <p className="text-sm text-ink-muted">
              Il y en a encore {data.total - data.hits.length} : ajoutez un mot ou un filtre pour les trouver.
            </p>
          )
        ) : null}
      </div>
    </div>
  );
}

function Choice({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={selected} onClick={onClick}>
      {children}
    </button>
  );
}

// Les cartes et la fiche de celle qu'on touche.
export function VariantGrid({ hits, busy, onPick, onRemove, quantities, disabledReferences = [] }: CardActions & { hits: VariantHit[]; busy: boolean }) {
  const [detail, setDetail] = useState<VariantHit | null>(null);
  return (
    <>
      <ul className="variant-grid" aria-busy={busy}>
        {hits.map((hit) => (
          <li key={hit.reference}>
            <VariantCard
              hit={hit}
              disabled={disabledReferences.includes(hit.reference)}
              onTicket={quantities?.[hit.reference]}
              onPick={onPick}
              onRemove={onRemove}
              onDetail={setDetail}
            />
          </li>
        ))}
      </ul>
      {/* La fiche suit la liste : un prix d'achat débloqué entre-temps s'y affiche aussi. */}
      <VariantDetailDialog hit={hits.find((item) => item.reference === detail?.reference) ?? detail} onClose={() => setDetail(null)} />
    </>
  );
}

// La carte d'une variante, comme sur une vraie caisse (refaite le 23/12) : la photo en grand, le nom, les options, le prix.
// Toucher la carte ouvre sa fiche. On ajoute seulement avec le « + » (19/11 : cliquer la carte ajoutait deux fois sans qu'on
// le voie) ; une fois dans le ticket, la carte s'encadre et « − 2 + » permet de changer d'avis sans quitter la liste. La fiche et
// les boutons sont côte à côte dans le code, car un bouton dans un bouton n'est pas permis en HTML.
function VariantCard({
  hit,
  disabled,
  onTicket,
  onPick,
  onRemove,
  onDetail,
}: {
  hit: VariantHit;
  disabled: boolean;
  onTicket: OnTicket | undefined;
  onPick?: (hit: VariantHit) => void;
  onRemove?: (hit: VariantHit) => void;
  onDetail: (hit: VariantHit) => void;
}) {
  const name = hit.productName;
  // La couleur a sa puce sur la photo : la ligne du dessous ne la répète pas.
  const { Couleur: color, ...options } = hit.options;
  const owner = useIsOwner();
  return (
    <div className="variant-card" data-picked={onTicket !== undefined} data-disabled={disabled}>
      <button type="button" className="variant-body" aria-label={`Voir la fiche de ${name}`} onClick={() => onDetail(hit)}>
        <span className="variant-photo">
          <DevicePhoto name={hit.productName} src={hit.image} alt="" sizes="(min-width: 1024px) 200px, 45vw" className="p-3" />
          <ColorTag color={color} className="absolute bottom-2 left-2 max-w-[calc(100%-1rem)]" />
        </span>
        <span className="flex w-full flex-1 flex-col gap-0.5 px-3 pt-2.5">
          <span className="line-clamp-2 text-sm leading-tight font-semibold">{name}</span>
          <span className="flex flex-wrap items-center gap-1 text-xs text-ink-muted">
            <ConditionBadge condition={hit.condition} />
            {Object.keys(options).length ? <span className="line-clamp-2">{formatOptions(options)}</span> : null}
          </span>
          {/* La limite de la négociation : visible au Gérant, jamais sur le site. */}
          {owner && hit.purchasePrice !== null ? (
            <span className="text-xs text-ink-muted">
              Achat : <Cost>{formatPrice(hit.purchasePrice)}</Cost>
            </span>
          ) : null}
        </span>
      </button>
      <div className="flex items-end justify-between gap-2 p-3 pt-1.5">
        <span className="min-w-0">
          <span className="block font-display text-base font-extrabold whitespace-nowrap tabular-nums">{formatPrice(hit.price)}</span>
          <span className="block text-xs text-ink-muted">{disabled ? "Déjà ajouté" : `${hit.stock} en stock`}</span>
        </span>
        {!onPick || onTicket ? null : (
          <button type="button" className="variant-add" aria-label={`Ajouter ${name}`} disabled={disabled} onClick={() => onPick(hit)}>
            <PlusIcon size={22} />
          </button>
        )}
      </div>
      {onPick && onTicket ? (
        // Dans le ticket : le « − » retire un exemplaire (le dernier retire la ligne), le « + » s'arrête au stock.
        <div role="group" aria-label={`${name} dans le ticket`} className="variant-steps">
          {onRemove ? (
            <button type="button" aria-label={`Retirer un ${name}`} onClick={() => onRemove(hit)}>
              −
            </button>
          ) : null}
          <span className="flex flex-1 items-center justify-center text-sm font-bold whitespace-nowrap tabular-nums" aria-live="polite">
            {onTicket.quantity} au ticket
          </span>
          <button type="button" aria-label={`Ajouter un ${name}`} disabled={disabled || onTicket.atLimit} onClick={() => onPick(hit)}>
            +
          </button>
        </div>
      ) : null}
    </div>
  );
}
