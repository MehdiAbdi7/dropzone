import type { Tone } from "./tone";

// Où en est une commande ou une réparation, d'un coup d'œil (23/12) : le nom de l'étape, et sous lui un rail d'un trait par
// étape. Les étapes faites sont bleues, celle en cours prend la couleur de ce qu'elle demande, les suivantes restent
// grises. `at` : le rang de l'étape en cours (à partir de 0), ou null pour une sortie (annulée, expirée), sans rail.
export default function StepBadge({ label, tone, at = null, total = 0 }: { label: string; tone: Tone; at?: number | null; total?: number }) {
  return (
    <span className="step-badge" data-tone={tone}>
      <span className="step-badge-label">{label}</span>
      {at !== null && total > 1 ? (
        <span className="step-rail" role="img" aria-label={`Étape ${at + 1} sur ${total}`}>
          {Array.from({ length: total }, (_, index) => (
            <span key={index} data-state={index < at ? "done" : index === at ? "current" : "next"} />
          ))}
        </span>
      ) : null}
    </span>
  );
}
