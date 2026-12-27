"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type CSSProperties, type KeyboardEvent, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import BrandName from "@/components/ui/BrandName";
import { CheckIcon, ChevronDownIcon, ChevronRightIcon, CloseIcon, RestartIcon } from "@/components/ui/icons";
import { type JourneyStep, type JourneyStepKey, journeyBackHref } from "./journey";
import JourneyChoiceList, { type JourneyContext } from "./JourneyChoiceList";
import type { JourneyChoice } from "./journeyChoices";
import { forgetShopPage, resultsHref, subscribeBoutiqueMemory } from "./shopMemory";
import { useListDismiss } from "./useListDismiss";

// Le parcours d'achat des pages d'un appareil (25/11, demande de Mehdi), à la place du fil d'Ariane :
// où en est le client, ce qu'il a choisi, ce qui reste, et de quoi revenir à une étape en un geste.
// Les deux affichages sont dans la page, le CSS n'en montre qu'un (1024 px, `lg`) : rien ne se mesure
// pendant le rendu.
// - Ordinateur : les étapes sur une ligne. Une étape faite est un bouton qui ouvre la liste des autres
//   choix de cette étape (changer de marque sans repasser par les pages d'avant).
// - Téléphone : bouton retour, « Étape N sur M », une icône de frise et la barre de progression, qui
//   ouvrent la feuille « Votre parcours » avec toutes les étapes.

// La dernière étape est la fiche : elle prend les couleurs d'une étape faite dès qu'elle montre un appareil.
const look = (step: JourneyStep) => (step.value === null ? "current" : "done");

function StepDot({ step, number }: { step: JourneyStep; number: number }) {
  return <span className="journey-dot">{step.value === null ? number : <CheckIcon size={14} />}</span>;
}

function StepText({ step }: { step: JourneyStep }) {
  return (
    <span className="journey-text">
      <span className="journey-k">{step.label}</span>
      <span className="journey-v">{step.brand && step.value ? <BrandName name={step.brand} beside={step.value} /> : (step.value ?? "À choisir")}</span>
    </span>
  );
}

// Une étape faite, sur ordinateur : son bouton et la liste qui s'ouvre dessous.
function StepMenu({
  step,
  number,
  context,
  conditions,
}: {
  step: JourneyStep;
  number: number;
  context: JourneyContext;
  conditions: JourneyChoice[];
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const { onKeyDown } = useListDismiss({ open, popover: true, rootRef, triggerRef, listRef, setOpen });

  return (
    <div ref={rootRef} className="journey-menu" onKeyDown={onKeyDown}>
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen(!open)}
        className="journey-step"
        data-status="done"
      >
        <StepDot step={step} number={number} />
        <StepText step={step} />
        <ChevronDownIcon size={14} className="journey-chevron" />
      </button>
      {open ? (
        <div className="filter-pop journey-pop">
          <p className="journey-head">Changer de {step.label.toLowerCase()}</p>
          <JourneyChoiceList
            step={step}
            context={context}
            conditions={conditions}
            listRef={listRef}
            onNavigate={() => setOpen(false)}
          />
        </div>
      ) : null}
    </div>
  );
}

export default function JourneyBar({
  steps,
  context,
  conditions,
}: {
  steps: JourneyStep[];
  context: JourneyContext;
  // Neuf scellé et Occasion, s'ils ont du stock.
  conditions: JourneyChoice[];
}) {
  const [sheet, setSheet] = useState(false);
  const [expanded, setExpanded] = useState<JourneyStepKey | null>(null);
  const routeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  // Une fiche ouverte depuis une recherche ramène à ses résultats.
  const pathname = usePathname();
  const results = useSyncExternalStore(subscribeBoutiqueMemory, () => resultsHref(pathname), () => null);
  const back = results ?? journeyBackHref(steps);
  // La barre ne suit plus sur téléphone et tablette debout (27/12, demande de Mehdi) : une fois sortie de l'écran, son bouton « Retour »
  // passe dans l'en-tête, à côté du logo. 80 px : la hauteur de l'en-tête, qui la cache déjà.
  const navRef = useRef<HTMLElement>(null);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setGone(!entry.isIntersecting && entry.boundingClientRect.top < 80), { rootMargin: "-80px 0px 0px 0px" });
    if (navRef.current) observer.observe(navRef.current);
    return () => observer.disconnect();
  }, []);
  const headerSlot = gone ? document.getElementById("header-back") : null;

  function closeSheet() {
    setSheet(false);
    setExpanded(null);
    routeRef.current?.focus();
  }

  function onSheetKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape") {
      event.stopPropagation();
      closeSheet();
    }
  }

  return (
    // La barre a le fond de la visionneuse qu'elle surmonte (remarque de Mehdi, 25/11), sombre dans les deux thèmes.
    <nav ref={navRef} aria-label="Parcours d'achat" className="journey neon-deco journey-poster">
      {back && headerSlot
        ? createPortal(
            <Link href={back} className="icon-btn bg-blue text-white shadow-none lg:hidden" aria-label="Retour">
              <ChevronRightIcon size={26} className="rotate-180" />
            </Link>,
            headerSlot,
          )
        : null}
      <div className="journey-row">
        {back ? (
          <Link href={back} className="journey-back" aria-label="Retour">
            <ChevronRightIcon size={30} className="rotate-180" />
          </Link>
        ) : null}

        <ol className="journey-steps">
          {steps.map((step, index) => (
            <li key={step.key} className="journey-item" data-status={look(step)}>
              {step.href ? (
                <StepMenu step={step} number={index + 1} context={context} conditions={conditions} />
              ) : (
                <div className="journey-step" data-status={look(step)} aria-current="step">
                  <StepDot step={step} number={index + 1} />
                  <StepText step={step} />
                </div>
              )}
            </li>
          ))}
        </ol>

        {/* Ordinateur : efface la mémoire de la boutique et repart de la première étape (sur téléphone, le même lien est dans « Votre parcours »). */}
        <Link href="/boutique" onClick={forgetShopPage} className="journey-restart" aria-label="Recommencer" title="Recommencer">
          <RestartIcon size={18} />
        </Link>

        <div className="journey-info">
          <p className="journey-kicker">
            Étape {steps.length} sur {steps.length}
          </p>
          <p className="journey-title">{steps.at(-1)?.label}</p>
        </div>
        <button ref={routeRef} type="button" aria-label="Voir tout le parcours" onClick={() => setSheet(true)} className="journey-route neon-deco">
          {/* Un chevron (05/12, remarque de Mehdi) : l'icône du parcours était la même que « Suivi » dans la barre du bas. */}
          <ChevronDownIcon size={20} />
        </button>
      </div>

      <button
        type="button"
        aria-label="Voir tout le parcours"
        onClick={() => setSheet(true)}
        className="journey-bars"
        style={{ "--journey-steps": steps.length } as CSSProperties}
      >
        {steps.map((step) => (
          <span key={step.key} data-status={look(step)} />
        ))}
      </button>

      {sheet
        ? createPortal(
            <div className="picker-layer" onKeyDown={onSheetKeyDown}>
              <button type="button" aria-label="Fermer le parcours" tabIndex={-1} onClick={closeSheet} className="picker-backdrop" />
              <div role="dialog" aria-modal="true" aria-labelledby={titleId} className="picker-panel neon-deco">
                <span className="neon-tube window-tube" aria-hidden="true" />
                <div className="picker-head">
                  <h2 id={titleId} className="window-title mr-auto">
                    Votre parcours
                  </h2>
                  <Link href="/boutique" onClick={forgetShopPage} className="journey-restart journey-restart--sheet" aria-label="Recommencer" title="Recommencer">
                    <RestartIcon size={18} />
                  </Link>
                  <button type="button" aria-label="Fermer" onClick={closeSheet} className="icon-btn" autoFocus>
                    <CloseIcon size={18} />
                  </button>
                </div>
                <ol className="picker-list journey-timeline">
                  {steps.map((step, index) => (
                    <li key={step.key} data-status={look(step)}>
                      <StepDot step={step} number={index + 1} />
                      {step.href ? (
                        <button
                          type="button"
                          aria-expanded={expanded === step.key}
                          onClick={() => setExpanded(expanded === step.key ? null : step.key)}
                          className="journey-row-button"
                        >
                          <StepText step={step} />
                          <span className="journey-change">{expanded === step.key ? "Fermer" : "Changer"}</span>
                        </button>
                      ) : (
                        <div className="journey-row-button" aria-current="step">
                          <StepText step={step} />
                          {step.value === null ? <span className="journey-now">en cours</span> : null}
                        </div>
                      )}
                      {expanded === step.key ? (
                        <div className="journey-alts">
                          <JourneyChoiceList step={step} context={context} conditions={conditions} onNavigate={closeSheet} />
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ol>
              </div>
            </div>,
            document.body,
          )
        : null}
    </nav>
  );
}
