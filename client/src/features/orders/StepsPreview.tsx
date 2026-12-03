// Avant toute recherche, sous le formulaire de suivi (03/12) : ce que le client va voir avancer, étape par étape.
export default function StepsPreview({ title, steps }: { title: string; steps: { title: string; text: string }[] }) {
  return (
    <section aria-label={title} className="space-y-3 pt-4">
      <h2 className="text-center text-lg">{title}</h2>
      <ol className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))]">
        {steps.map((step, index) => (
          <li key={step.title} className="card space-y-2 p-3 text-center">
            <span aria-hidden="true" className="mx-auto grid size-8 place-items-center rounded-full bg-blue text-sm font-bold text-on-brand">
              {index + 1}
            </span>
            <p className="font-display text-sm font-bold">{step.title}</p>
            <p className="text-xs text-ink-muted">{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
