import type { ComponentType } from "react";
import { CheckIcon } from "@/components/ui/icons";
import type { Tone } from "./orderTone";
import { TONE_BAR, TONE_SOLID, TONE_TEXT } from "./orderTone";

// Les étapes (27/12, à la place du serpent) : des parts égales, une pastille à icône par étape, reliées par un trait.
// Faite : verte et cochée ; en cours : la couleur de son étape, allumée ; à venir : grise.
export type BarStep = {
  label: string;
  state: "done" | "current" | "upcoming" | "exit" | "skipped";
  icon?: ComponentType<{ size?: number }>;
  note?: string | null;
};

export default function OrderSteps({ steps, tone }: { steps: BarStep[]; tone: Tone }) {
  // Avec des dates (réparation, cinq étapes), une ligne ne tient pas sur un téléphone : les étapes passent l'une sous l'autre.
  const stacked = steps.some((step) => step.note);
  return (
    <ol className={stacked ? "flex flex-col gap-4 sm:grid sm:grid-flow-col sm:auto-cols-fr sm:gap-0" : "grid grid-flow-col auto-cols-fr"}>
      {steps.map((step, index) => {
        const done = step.state === "done";
        const current = step.state === "current" || step.state === "exit";
        const Icon = done ? CheckIcon : step.icon;
        return (
          <li
            key={step.label}
            aria-current={current ? "step" : undefined}
            className={`relative min-w-0 ${stacked ? "flex items-center gap-3 sm:flex-col sm:gap-2 sm:text-center" : "flex flex-col items-center gap-2 text-center"}`}
          >
            {index > 0 ? (
              // Le trait vers l'étape d'avant : en travers, ou debout quand les étapes sont empilées.
              <span
                aria-hidden="true"
                className={`absolute rounded-full ${done || current ? TONE_BAR[current ? tone : "green"] : "bg-line"} ${
                  stacked ? "-top-4 left-[1.125rem] h-4 w-1 sm:top-[1.125rem] sm:-left-1/2 sm:h-1 sm:w-full" : "top-[1.125rem] -left-1/2 h-1 w-full"
                }`}
              />
            ) : null}
            <span
              aria-hidden="true"
              className={`relative z-10 grid size-10 shrink-0 place-items-center rounded-full border-2 ${
                done ? `border-transparent ${TONE_SOLID.green}` : current ? `border-transparent shadow-[0_0_18px_currentColor] ${TONE_SOLID[tone]}` : "border-line bg-surface-2 text-ink-muted"
              }`}
            >
              {Icon ? <Icon size={18} /> : <span className="text-sm font-bold">{index + 1}</span>}
            </span>
            <span className={`min-w-0 text-[0.6875rem] leading-tight sm:px-2 font-bold sm:text-sm ${stacked ? "max-sm:text-sm" : ""} ${current ? TONE_TEXT[tone] : done ? "" : "text-ink-muted"}`}>
              <span className={step.state === "skipped" ? "line-through" : ""}>{step.label}</span>
              {step.note ? <span className="block text-xs font-normal text-ink-muted">{step.note}</span> : null}
              <span className="sr-only">{done ? " : fait" : current ? " : en cours" : step.state === "upcoming" ? " : à venir" : ""}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
