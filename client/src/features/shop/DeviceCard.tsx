"use client";

import Link from "next/link";
import { type CSSProperties, type ReactNode, useState } from "react";
import BrandName from "@/components/ui/BrandName";
import CardPrice from "@/components/ui/CardPrice";
import { CashIcon, CheckIcon, CloseIcon } from "@/components/ui/icons";
import { CONDITION_LABELS } from "@/config/catalog";
import { type Palette, swatchOf } from "@/config/colors";
import { CARD_CLASS, CardChips } from "@/features/products/ProductCard";
import { formatPrice } from "@/lib/format";
import type { Category, ProductKind } from "@/types/api";
import { cardColors, type Choice, type Side, sideOf, sideStart, statesOf } from "./cardColors";
import ColorDots from "./ColorDots";
import ColorPhoto from "./ColorPhoto";
import { CARD_SIZES } from "./photosAhead";
import { kindIcon } from "./colors";
import { wrapIndex } from "./colorViewerRules";
import { type Match, offerHref } from "./deviceSearch";
import type { JourneyCondition } from "./journey";
import { realSize } from "./realSize";
import type { Delta } from "./turntable";
import { configOf, unitChips } from "./variantNames";
import { byVariant } from "./variantViewerRules";
import VariantStepper from "./VariantStepper";

const BADGES: Record<JourneyCondition, string> = { new: "badge-new", refurbished: "badge-refurb" };
const OPEN: Record<JourneyCondition, string> = { new: "Voir le neuf", refurbished: "Voir l'occasion" };
const ONLY: Record<JourneyCondition, string> = { new: "Neuf uniquement", refurbished: "Occasion uniquement" };
const NONE: Record<JourneyCondition, string> = { new: "Aucun neuf en stock", refurbished: "Aucune occasion en stock" };
// Côte à côte, le bouton des occasions est rouge (22/12, demande de Mehdi) ; seul sur sa carte, il est bleu comme partout.
const BUTTONS: Record<JourneyCondition, string> = { new: "btn-primary", refurbished: "btn-deal" };

// La carte d'un appareil trouvé (24/12, demandes de Mehdi). Les ronds changent sa couleur sur place : la photo, le prix et le lien
// suivent. Un état choisi : la carte de « Nos derniers arrivages ». Sans état choisi : une carte double, posée à côté de son modèle
// (ModelMoment), le neuf à gauche et l'occasion à droite, chacun avec sa couleur et son prix ; le côté qu'on n'a pas le dit.
// La couleur montrée est une puce en haut à droite de chaque côté (25/12, demande de Mehdi). Un PC n'a pas de ronds. Une occasion écrit son stockage et son
// prix, « Dès » quand on en a plusieurs : son état, ses défauts et ses autres variantes sont sur la page du produit (25/12, demande de
// Mehdi).
import { type PickedUsage, pickedUsages, USAGE_TIERS, usageShort, variantUsage } from "./usage";
export default function DeviceCard({
  device,
  category,
  condition,
  palette,
  onOpen,
}: {
  device: Match;
  category: Category;
  condition: JourneyCondition | null;
  palette: Palette;
  // Prévenu de la fiche qui s'ouvre : sa flèche de retour ramènera ici.
  onOpen: (href: string) => void;
}) {
  const states = statesOf(condition);
  const byColor = !byVariant(category.kind);
  const single = states.length === 1;
  // La couleur choisie de chaque côté (25/12, demande de Mehdi) : en changer pour le neuf ne touche pas à l'occasion.
  const [picked, setPicked] = useState<Partial<Record<JourneyCondition, string>>>({});
  // Sans ronds, aucune couleur n'est choisie : un choix resté d'avant ne remplace pas la photo du modèle par l'icône.
  const startOf = (state: JourneyCondition) => (byColor ? sideStart(device, state) : null);
  const colorOf = (state: JourneyCondition) => (byColor ? picked[state] : null) ?? startOf(state);
  const pick = (state: JourneyCondition, color: string) => setPicked({ ...picked, [state]: color });
  // Le neuf choisi, retenu par son nom : le 512 Go reste choisi quand on change de couleur, si on l'a aussi.
  const [wanted, setWanted] = useState<string | null>(null);
  const chosenOf = ({ choices }: Side) => choices.find(({ label }) => label === wanted) ?? choices[0];

  // Une couleur sans photo : l'icône, comme sur la page des couleurs ; la photo générale ne vaut que pour la couleur de départ. Un PC
  // ou une tablette montre la photo de sa couleur dès qu'elle est au Catalogue, et celle du modèle en attendant (24/12, demande de Mehdi).
  function photo(side: Side, state: JourneyCondition, chip?: ReactNode) {
    const chosen = chosenOf(side);
    const color = colorOf(state);
    const colors = device.colors ?? [];
    const photoOf = (name: string | null | undefined) => colors.find((one) => one.name === name)?.image ?? (!byColor || name === startOf(state) ? device.image : null) ?? kindIcon(category.kind);
    const at = colors.findIndex(({ name }) => name === color);
    const beside = (delta: Delta) => wrapIndex(colors.length, at, delta);
    // Plusieurs couleurs : le socle tourne sous le pouce (25/12, idée de Mehdi), en boucle comme sur la page des couleurs. Pas dans une
    // liste de cartes : le pouce y change de page (ProductSlides).
    const turn = !single && byColor && colors.length > 1 && {
      beside: (delta: Delta) => ({ src: photoOf(colors[beside(delta)].name), index: beside(delta) }),
      onTurn: (delta: Delta) => pick(state, colors[beside(delta)].name),
      peekAfter: state === "new" ? 600 : 900,
    };
    const shownColor = byColor ? color : chosen?.offer.options.Couleur;
    // La teinte de la couleur montrée : celle de la bombe derrière la photo (model-parade.css).
    const tint = shownColor ? swatchOf(shownColor, palette) : null;
    return (
      <div className="card-photo" data-spray="" style={tint ? ({ "--tint": tint } as CSSProperties) : undefined}>
        <ColorPhoto src={photoOf(shownColor)} index={byColor ? at : side.choices.indexOf(chosen)} sizes={CARD_SIZES} turn={turn || undefined}>
          {chip}
        </ColorPhoto>
      </div>
    );
  }
  function choice(state: JourneyCondition) {
    const color = colorOf(state);
    if (!color) return null;
    const colors = cardColors(device, state);
    return (
      <div className="device-colors" style={{ "--count": colors.length } as CSSProperties}>
        {single ? (
          <p className="max-w-full truncate text-[0.7rem] text-ink-muted sm:text-xs" aria-live="polite">
            <span className="max-sm:sr-only">Couleur : </span>
            {/* Une seule couleur : pas de ronds, la pastille suffit. */}
            {colors.length < 2 ? <ColorName name={color} palette={palette} /> : <span className="font-semibold text-ink">{color}</span>}
          </p>
        ) : null}
        {colors.length > 1 ? (
          <ColorDots
            colors={colors}
            current={colors.findIndex(({ name }) => name === color)}
            palette={palette}
            label={`Couleur du ${device.name}, ${CONDITION_LABELS[state].toLowerCase()}`}
            onPick={(next) => pick(state, colors[next].name)}
          />
        ) : null}
      </div>
    );
  }
  // Ce que la carte montre d'un état dans une couleur. Une couleur qui n'existe que dans l'autre état, que le filtre écarte : on l'a, la
  // carte la montre et le dit (24/12, demande de Mehdi : ne pas confondre avec une couleur qu'on n'a pas).
  function show(name: string | null, state: JourneyCondition): Shown {
    const side = sideOf(device, name, state);
    if (!single) return { side, label: OPEN[state] };
    const other = sideOf(device, name, state === "new" ? "refurbished" : "new");
    return side.choices.length === 0 && other.choices.length > 0 ? { side: other, label: OPEN[other.condition], note: ONLY[other.condition] } : { side, label: "Voir le produit" };
  }
  const offer = (shown: Shown, state: JourneyCondition, button: string) => (
    <Offer
      device={device}
      shown={shown}
      chosen={chosenOf(shown.side)}
      every={(byColor ? (device.colors ?? []).map(({ name }) => name) : [null]).map((name) => show(name, state))}
      kind={category.kind}
      byColor={byColor}
      detailed={!byColor && !single}
      color={colorOf(state)}
      palette={palette}
      button={button}
      onOpen={onOpen}
      onColor={(color) => pick(state, color)}
      onPick={setWanted}
    />
  );

  if (single) {
    const [state] = states;
    const shown = show(colorOf(state), state);
    const { side } = shown;
    return (
      <article className={`${CARD_CLASS} neon-deco neon-plain device-card`} style={{ "--size": realSize(device, category.kind) } as CSSProperties}>
        {photo(side, state)}
        <div className="device-body">
          <span className={`badge ${BADGES[side.condition]}`}>{CONDITION_LABELS[side.condition]}</span>
          <p className="card-brand">
            <BrandName name={device.maker ?? category.name} />
          </p>
          <h3 className="line-clamp-3 text-[0.8rem] leading-snug sm:text-[0.95rem]">{device.name}</h3>
          {choice(state)}
          {offer(shown, state, "btn-primary")}
        </div>
      </article>
    );
  }
  return (
    <article className="device-duo" data-dots={byColor ? "" : undefined}>
      {states.map((state) => {
        const shown = show(colorOf(state), state);
        const color = byColor ? colorOf(state) : chosenOf(shown.side)?.offer.options.Couleur;
        return (
          <section key={state} aria-label={CONDITION_LABELS[state]} className="duo-side" data-state={state}>
            {photo(
              shown.side,
              state,
              color ? (
                <p className="color-chip" aria-live="polite">
                  <span className="sr-only">Couleur : </span>
                  <ColorName name={color} palette={palette} />
                </p>
              ) : null,
            )}
            <div className="device-body">
              <span className={`badge ${BADGES[state]}`}>{CONDITION_LABELS[state]}</span>
              {choice(state)}
              {offer(shown, state, BUTTONS[state])}
            </div>
          </section>
        );
      })}
    </article>
  );
}

function ColorName({ name, palette }: { name: string; palette: Palette }) {
  const swatch = swatchOf(name, palette);
  return (
    <span className="font-semibold text-ink">
      {swatch ? <span aria-hidden="true" className="me-1 inline-block size-3 rounded-full border border-white/40 align-[-0.125rem]" style={{ background: swatch }} /> : null}
      {name}
    </span>
  );
}

// Ce qu'on a dans un état : l'essentiel de l'appareil, son prix et le bouton. Le bouton est le vrai lien, il réagit donc à la souris ;
// un second lien, caché aux lecteurs d'écran et au clavier, rend cliquable le reste de la carte ou de sa moitié. On n'en a pas : la
// carte le dit, et propose la couleur qu'on a.
function Offer({
  device,
  shown,
  chosen,
  every,
  kind,
  byColor,
  detailed,
  color,
  palette,
  button,
  onOpen,
  onColor,
  onPick,
}: {
  device: Match;
  shown: Shown;
  // La variante choisie ; absente : on n'en a pas.
  chosen: Choice | undefined;
  // Ce que montrerait chaque couleur de la carte.
  every: Shown[];
  kind: ProductKind;
  // Ses ronds de couleur ; sinon un PC, qui se choisit par sa configuration.
  byColor: boolean;
  // La configuration ligne par ligne, à la place des puces.
  detailed: boolean;
  color: string | null;
  palette: Palette;
  // La classe de sa couleur.
  button: string;
  onOpen: (href: string) => void;
  onColor: (color: string) => void;
  onPick: (label: string) => void;
}) {
  const { side, label } = shown;
  const { condition, choices, from, fits, elsewhere } = side;
  const text = (view: Shown, choice: Choice | undefined) => {
    const { storage } = view.side;
    // Une occasion dit son stockage, sa page dit le reste (25/12, demande de Mehdi) : défauts, pièces et limitations.
    const chips = !choice || detailed ? [] : byColor && storage ? [storage] : unitChips(choice, view.side.choices, kind);
    const config = choice && detailed ? configOf(choice.offer, device.stock, kind) : [];
    // Deux textes de même clé ont la même hauteur.
    // La gamme de cette configuration dans chaque usage du PC.
    const tiers = choice && !byColor ? pickedUsages(variantUsage(device.usage, choice.offer.usage)).filter((one) => one.tier) : [];
    const key = JSON.stringify(choice ? [view.side.choices.length > 1, view.side.fits, view.note, chips, config, tiers] : [Boolean(view.side.elsewhere)]);
    return { key, node: <OfferText key={key} shown={view} chosen={choice} chips={chips} config={config} tiers={tiers} color={color} palette={palette} onPick={onPick} /> };
  };
  // Une seule fois chaque texte : huit couleurs en « 256 Go » n'en font qu'un.
  const sizers = new Map(every.flatMap((view) => (view.side.choices.length > 0 ? view.side.choices : [undefined]).map((choice) => text(view, choice))).map(({ key, node }) => [key, node]));
  const href = chosen ? offerHref(device.slug, chosen.offer) : null;
  return (
    <>
      <div className="offer-texts">
        {text(shown, chosen).node}
        {[...sizers.values()]}
      </div>
      {chosen && href ? (
        <>
          <Link
            href={href}
            onClick={() => onOpen(href)}
            aria-label={[label, device.name, CONDITION_LABELS[condition], color ?? chosen.offer.options.Couleur, choices.length > 1 ? chosen.label : null, `${from ? "dès " : ""}${formatPrice(chosen.offer.price)}`].filter(Boolean).join(", ")}
            className={`btn btn-calm btn-go btn-small w-full ${fits ? button : "btn-outline"}`}
          >
            <span>{label}</span>
          </Link>
        </>
      ) : elsewhere && color !== null ? (
        <button type="button" aria-label={`Voir en ${elsewhere}`} className="btn btn-outline btn-small sold-out-color" onClick={() => onColor(elsewhere)}>
          <span aria-hidden="true" style={{ background: swatchOf(elsewhere, palette) ?? "#888888" }} />
          <span>{elsewhere}</span>
        </button>
      ) : (
        // Rien à proposer : la place du bouton reste.
        <span aria-hidden="true" className="btn btn-small invisible w-full" />
      )}
    </>
  );
}

// Ce que la carte montre d'un état : ce qu'on y a, le texte du bouton, et ce qu'il faut savoir avant le prix.
type Shown = { side: Side; label: string; note?: string };

// Le texte d'une offre, du choix de la variante au prix. La carte pose dessous, invisibles, ceux de ses autres couleurs et variantes :
// le plus haut donne sa hauteur, et rien ne bouge quand on en change (24/12, demande de Mehdi ; device-card.css).
function OfferText({
  shown: { side, note },
  chosen,
  chips,
  config,
  tiers,
  color,
  palette,
  onPick,
}: {
  shown: Shown;
  chosen: Choice | undefined;
  chips: string[];
  // Ligne par ligne, à la place d'une partie des puces ; `null` : le Catalogue ne le dit pas.
  config: [string, string | null][];
  tiers: PickedUsage[];
  color: string | null;
  palette: Palette;
  onPick: (label: string) => void;
}) {
  const { condition, choices, byStorage, from, fits, elsewhere } = side;
  if (!chosen) {
    return (
      <div className="offer-text">
        <p className="sold-out">
          <CloseIcon size={13} />
          Pas disponible
        </p>
        <div className="device-price">
          <p className="sold-out-note">{elsewhere ? "Disponible en" : NONE[condition]}</p>
        </div>
      </div>
    );
  }
  const { offer } = chosen;
  // Pas de ronds de couleur (un PC) : la couleur s'écrit.
  const written = color === null && Boolean(offer.options.Couleur);
  return (
    <div className="offer-text">
      {/* À la place de « Disponible » : une ligne de plus rétrécissait la photo (25/12). */}
      {fits ? (
        <p className="in-stock">
          <CheckIcon size={13} />
          Disponible
        </p>
      ) : (
        <p className="budget-note budget-ink">
          <CashIcon size={13} className="shrink-0" />
          Hors budget
        </p>
      )}
      {choices.length > 1 ? <VariantStepper labels={choices.map(({ label }) => label)} byStorage={byStorage} current={choices.indexOf(chosen)} onPick={(index) => onPick(choices[index].label)} /> : null}
      {config.length > 0 ? (
        <dl className="device-config">
          {config.map(([key, value]) => (
            <div key={key} data-key={key}>
              <dt>{key}</dt>
              <dd data-unknown={value ? undefined : ""}>{value ?? "Non précisé"}</dd>
            </div>
          ))}
        </dl>
      ) : written ? (
        <p className="text-[0.7rem] text-ink-muted sm:text-xs">
          Couleur : <ColorName name={offer.options.Couleur} palette={palette} />
        </p>
      ) : null}
      {tiers.length > 0 ? (
        <dl className="device-tiers">
          {tiers.map(({ label, tier }) => (
            <div key={label} data-tier={tier}>
              <dt>{usageShort(label)}</dt>
              <dd className="tier-name">{USAGE_TIERS.find((one) => one.slug === tier)?.label}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {/* La mention sur la ligne des puces (26/12) : sur sa propre ligne, elle rétrécissait les photos de toute la rangée, même cachée. */}
      {note ? (
        <p className="offer-note max-w-full truncate text-xs text-ink-muted">
          <span className="font-semibold text-ink">{note}</span>
          {chips.map((chip) => ` · ${chip}`)}
        </p>
      ) : (
        <CardChips chips={chips} />
      )}
      <div className="device-price">
        <CardPrice label={from ? "Dès" : "Prix"} price={offer.price} />
      </div>
    </div>
  );
}
