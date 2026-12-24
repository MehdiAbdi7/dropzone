"use client";

import Link from "next/link";
import { useState } from "react";
import CardPrice from "@/components/ui/CardPrice";
import { CONDITION_LABELS } from "@/config/catalog";
import { type Palette, swatchOf } from "@/config/colors";
import { CARD_CLASS, CardChips } from "@/features/products/ProductCard";
import { formatPrice } from "@/lib/format";
import type { Category } from "@/types/api";
import { cardColors, type Side, sideOf, startColor, statesOf } from "./cardColors";
import ColorDots from "./ColorDots";
import ColorPhoto from "./ColorPhoto";
import { kindIcon } from "./colors";
import { type Match, offerHref, type StateChoice } from "./deviceSearch";
import type { JourneyCondition } from "./journey";
import { unitChips } from "./variantNames";
import VariantStepper from "./VariantStepper";

const BADGES: Record<JourneyCondition, string> = { new: "badge-new", refurbished: "badge-refurb" };
const OPEN: Record<JourneyCondition, string> = { new: "Voir le neuf", refurbished: "Voir l'occasion" };
// Côte à côte, le bouton des occasions est rouge (22/12, demande de Mehdi) ; seul sur sa carte, il est bleu comme partout.
const BUTTONS: Record<JourneyCondition, string> = { new: "btn-primary", refurbished: "btn-deal" };
const SIZES = "(min-width: 640px) 330px, 46vw";

// La carte d'un appareil trouvé (24/12, demandes de Mehdi). Les ronds changent sa couleur sur place : la photo, le prix et le lien
// suivent. Un état choisi : la carte de « Nos derniers arrivages ». « Les deux » : une carte double, qui prend la place de deux, le
// neuf à gauche et l'occasion à droite, chacun avec son prix ; le côté qu'on n'a pas est éteint.
export default function DeviceCard({
  device,
  category,
  condition,
  palette,
  bare = false,
  onOpen,
}: {
  device: Match;
  category: Category;
  condition: StateChoice | null;
  palette: Palette;
  // La carte double sans son cadre ni son nom : posée dans un bloc qui les a déjà (ModelMoment).
  bare?: boolean;
  // Prévenu de la fiche qui s'ouvre : sa flèche de retour ramènera ici.
  onOpen: (href: string) => void;
}) {
  const states = statesOf(condition);
  const colors = cardColors(device, states);
  const start = startColor(device);
  const [picked, setPicked] = useState<string | null>(null);
  const color = picked ?? start;
  const index = colors.findIndex(({ name }) => name === color);
  const swatch = color ? swatchOf(color, palette) : null;

  // Une couleur sans photo : l'icône, comme sur la page des couleurs. La photo générale ne vaut que pour la couleur de départ.
  const src = colors[index]?.image ?? (color === start ? device.image : null) ?? kindIcon(category.kind);
  const photo = (
    <div className="card-photo">
      <ColorPhoto src={src} from={index < 0 ? 0 : (index + 0.5) / colors.length - 0.5} sizes={SIZES} />
    </div>
  );
  const name = (
    <>
      <p className="text-[0.7rem] font-semibold text-ink-muted sm:text-xs">{device.maker ?? category.name}</p>
      <h3 className="line-clamp-3 text-[0.8rem] leading-snug sm:text-[0.95rem]">{device.name}</h3>
    </>
  );
  const choice = color ? (
    <div className="device-colors">
      <p className="max-w-full truncate text-[0.7rem] text-ink-muted sm:text-xs" aria-live="polite">
        <span className="max-sm:sr-only">Couleur : </span>
        {/* Une seule couleur : pas de ronds, la pastille suffit. */}
        {colors.length < 2 && swatch ? <span aria-hidden="true" className="me-1 inline-block size-3 rounded-full border border-white/40 align-[-0.125rem]" style={{ background: swatch }} /> : null}
        <span className="font-semibold text-ink">{color}</span>
      </p>
      {colors.length > 1 ? <ColorDots colors={colors} current={index} palette={palette} label={`Couleur du ${device.name}`} onPick={(next) => setPicked(colors[next].name)} /> : null}
    </div>
  ) : null;
  const offer = (side: Side, label: string, button: string) => <Offer device={device} side={side} color={color} label={label} button={button} onOpen={onOpen} onColor={setPicked} />;

  if (states.length === 1) {
    const side = sideOf(device, color, states[0]);
    return (
      <article className={`${CARD_CLASS} neon-deco device-card`} data-off={isOff(side)}>
        {photo}
        <div className="device-body">
          <span className={`badge ${BADGES[side.condition]}`}>{CONDITION_LABELS[side.condition]}</span>
          {name}
          {choice}
          {offer(side, "Voir le produit", "btn-primary")}
        </div>
      </article>
    );
  }
  return (
    <article className={bare ? "device-duo" : "card neon-deco device-duo transition-[border-color,box-shadow] sm:hover:border-blue-ink sm:hover:shadow-[var(--shadow)]"}>
      <header className="duo-head">
        {bare ? null : <div className="min-w-0">{name}</div>}
        {choice}
      </header>
      {states.map((state) => {
        const side = sideOf(device, color, state);
        return (
          <section key={state} aria-label={CONDITION_LABELS[state]} className="duo-side" data-state={state} data-off={isOff(side)}>
            {photo}
            <div className="device-body">
              <span className={`badge ${BADGES[state]}`}>{CONDITION_LABELS[state]}</span>
              {offer(side, OPEN[state], BUTTONS[state])}
            </div>
          </section>
        );
      })}
    </article>
  );
}

// `data-off` : ce côté est éteint, on n'a rien à y vendre dans cette couleur ou ce budget.
const isOff = ({ choices, fits }: Side) => (choices.length > 0 && fits ? undefined : "");

// Ce qu'on a dans un état : l'essentiel de l'appareil, son prix et le bouton. Le bouton est le vrai lien, il réagit donc à la souris ;
// un second lien, caché aux lecteurs d'écran et au clavier, rend cliquable le reste de la carte ou de sa moitié. On n'en a pas : la
// carte le dit, et propose la couleur qu'on a.
function Offer({
  device,
  side: { condition, choices, byStorage, fits, elsewhere },
  color,
  label,
  button,
  onOpen,
  onColor,
}: {
  device: Match;
  side: Side;
  color: string | null;
  label: string;
  // La classe de sa couleur.
  button: string;
  onOpen: (href: string) => void;
  onColor: (color: string) => void;
}) {
  // La variante choisie, retenue par son nom : le 512 Go reste choisi quand on change de couleur, si on l'a aussi.
  const [wanted, setWanted] = useState<string | null>(null);
  const chosen = choices.find(({ label: one }) => one === wanted) ?? choices[0];
  if (!chosen) {
    return (
      <div className="device-none">
        <p>Pas disponible{elsewhere ? ` en ${color}` : ""}</p>
        {elsewhere ? (
          <button type="button" className="btn btn-outline btn-small" onClick={() => onColor(elsewhere)}>
            Voir en {elsewhere}
          </button>
        ) : null}
      </div>
    );
  }
  const { offer } = chosen;
  const href = offerHref(device.slug, offer);
  const link = { href, onClick: () => onOpen(href) };
  return (
    <>
      {choices.length > 1 ? (
        <VariantStepper labels={choices.map(({ label: one }) => one)} byStorage={byStorage} current={choices.indexOf(chosen)} onPick={(index) => setWanted(choices[index].label)} />
      ) : null}
      <CardChips chips={unitChips(chosen, choices)} />
      <div className="device-price">
        <CardPrice label="Prix" price={offer.price} />
        {fits ? null : <p>Hors de votre budget</p>}
      </div>
      <Link {...link} aria-hidden="true" tabIndex={-1} className="device-open" />
      <Link
        {...link}
        aria-label={[label, device.name, CONDITION_LABELS[condition], color, choices.length > 1 ? chosen.label : null, formatPrice(offer.price)].filter(Boolean).join(", ")}
        className={`btn btn-calm btn-go btn-small w-full ${fits ? button : "btn-outline"}`}
      >
        <span>{label}</span>
      </Link>
    </>
  );
}
