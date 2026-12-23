import { CheckIcon, CloseIcon } from "@/components/ui/icons";

// La frise d'une commande ou d'une réparation : une pastille par étape, reliées par un trait qui s'allume jusqu'où on en est.
// Bleu et coché, c'est fait ; rouge, c'est l'étape en cours (ou la sortie du circuit) ; gris, c'est à venir ; barré, c'est
// sauté. Chaque pastille est un bouton : on regarde une autre étape sans rien changer.
export type StepState = "done" | "current" | "upcoming" | "skipped" | "exit";

const STATE_TEXT: Record<StepState, string> = {
  done: "faite",
  current: "étape actuelle",
  upcoming: "à venir",
  skipped: "sautée",
  exit: "sortie",
};

export default function Stepper({
  label,
  steps,
  selected,
  onSelect,
}: {
  label: string;
  steps: { label: string; state: StepState }[];
  // L'étape regardée (null : aucune, la fenêtre montre les détails).
  selected: number | null;
  onSelect: (index: number) => void;
}) {
  return (
    <ol className="stepper" aria-label={label}>
      {steps.map((step, index) => (
        <li key={step.label} data-state={step.state} data-lit={step.state === "done" || step.state === "current" || step.state === "skipped"}>
          <button
            type="button"
            className="stepper-node"
            onClick={() => onSelect(index)}
            aria-current={step.state === "current" ? "step" : undefined}
            aria-pressed={selected === index}
            aria-label={`${step.label}, ${STATE_TEXT[step.state]}`}
          >
            {step.state === "exit" ? <CloseIcon /> : step.state === "done" ? <CheckIcon size={18} /> : index + 1}
          </button>
          {step.label}
        </li>
      ))}
    </ol>
  );
}
