import type { CSSProperties } from "react";
import { ArrowRightIcon, CheckIcon, RestartIcon } from "@/components/ui/icons";
import { useWindowBack } from "@/components/ui/Window";

// La barre du parcours de la boutique (JourneyBar), dans la fenêtre du catalogue : mêmes étapes, même dessin (classes
// `journey-*`). Sur le site, chaque étape est une page, donc un lien ; ici la page ne change pas : une étape faite est un bouton
// qui y revient.
export type PickerStep = {
  label: string;
  // Ce qu'on demande à cette étape, écrit en grand sur téléphone.
  ask: string;
  // Le choix fait ; null tant que l'étape attend une réponse.
  value: string | null;
  // Revenir choisir à cette étape.
  onClick: () => void;
};

export default function PickerJourney({ steps }: { steps: PickerStep[] }) {
  const current = steps.findIndex((step) => step.value === null);
  const statusOf = (index: number) => (index < current ? "done" : index === current ? "current" : "todo");
  // Dans une fenêtre, le retour monte dans son en-tête ; la flèche de la barre y est masquée (admin-windows.css).
  useWindowBack(current > 0 ? steps[current - 1].onClick : null);
  return (
    <nav aria-label="Où j'en suis" className="journey neon-deco">
      <div className="journey-row">
        <button type="button" className="journey-back" aria-label={`Retour : ${steps[current - 1].label}`} onClick={steps[current - 1].onClick}>
          <ArrowRightIcon size={18} className="rotate-180" />
        </button>
        <ol className="journey-steps">
          {steps.map((step, index) => {
            const status = statusOf(index);
            const content = (
              <>
                <span className="journey-dot">{status === "done" ? <CheckIcon size={14} /> : index + 1}</span>
                <span className="journey-text">
                  <span className="journey-k">{step.label}</span>
                  {status === "todo" ? null : <span className="journey-v">{step.value ?? "À choisir"}</span>}
                </span>
              </>
            );
            return (
              <li key={step.label} className="journey-item" data-status={status}>
                {status === "done" ? (
                  <button type="button" className="journey-step" data-status={status} title={`Changer : ${step.value}`} onClick={step.onClick}>
                    {content}
                  </button>
                ) : (
                  <div className="journey-step" data-status={status} aria-current={status === "current" ? "step" : undefined}>
                    {content}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        <button type="button" className="journey-restart" aria-label="Recommencer" title="Recommencer" onClick={steps[0].onClick}>
          <RestartIcon size={18} />
        </button>
        <div className="journey-info">
          <p className="journey-kicker">
            Étape {current + 1} sur {steps.length}
          </p>
          <p className="journey-title">{steps[current].ask}</p>
        </div>
      </div>
      <div aria-hidden="true" className="journey-bars" style={{ "--journey-steps": steps.length } as CSSProperties}>
        {steps.map((step, index) => (
          <span key={step.label} data-status={statusOf(index)} />
        ))}
      </div>
    </nav>
  );
}
