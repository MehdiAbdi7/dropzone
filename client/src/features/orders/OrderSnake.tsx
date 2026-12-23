import { snakePoints, type ProgressStep, type StepState } from "./orderProgress";

// Le serpent des étapes (04/12, demande de Mehdi) : un corps qui ondule d'une étape à l'autre. Le chemin parcouru et
// les étapes finies sont en bleu, l'étape en cours en rouge, la suite en gris ; commande terminée, tout passe au vert.
// Le corps est un SVG étiré à la largeur (`non-scaling-stroke` garde son épaisseur) ; les pastilles sont en HTML,
// posées aux mêmes pourcentages, donc rondes à toutes les largeurs.
const DOT: Record<StepState, string> = {
  done: "border-blue bg-blue text-on-brand",
  current: "border-red bg-red text-on-red shadow-[0_0_18px_var(--red)]",
  upcoming: "border-line bg-surface-2 text-ink-muted",
};

export default function OrderSnake({ steps, finished }: { steps: ProgressStep[]; finished: boolean }) {
  const points = snakePoints(steps.length);
  const first = points[0];
  const last = points[points.length - 1];
  // Une courbe d'un point à l'autre, les poignées à mi-chemin : le serpent arrive et repart à plat.
  const curve = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const middle = (from.x + to.x) / 2;
    return `M${from.x} ${from.y} C${middle} ${from.y} ${middle} ${to.y} ${to.x} ${to.y}`;
  };
  const travelled = finished ? "stroke-green" : "stroke-blue";
  const ahead = "stroke-line";
  // La queue (avant la première étape), puis un tronçon vers chaque étape suivante, puis le bout qui reste.
  const body = [
    { d: curve({ x: 0, y: 50 }, first), tone: travelled },
    ...points.slice(1).map((point, index) => ({ d: curve(points[index], point), tone: steps[index + 1].state === "upcoming" ? ahead : travelled })),
    { d: curve(last, { x: 100, y: 50 }), tone: finished ? travelled : ahead },
  ];

  return (
    // Le serpent tient dans les 7rem du haut ; la marge du bas laisse la place aux noms des boules basses.
    <div className="pb-9">
      <div className="relative h-28">
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" className="absolute inset-0 size-full">
          {body.map((part) => (
            <path key={part.d} d={part.d} className={part.tone} strokeWidth={10} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
        {/* Une étape = sa boule et son nom juste dessous (05/12), placés ensemble sur le serpent. */}
        <ol className="absolute inset-0">
          {steps.map((step, index) => (
            <li
              key={step.title}
              aria-current={step.state === "current" ? "step" : undefined}
              className="absolute flex -translate-x-1/2 flex-col items-center gap-1 text-center"
              // 1.25rem : la moitié d'une boule, pour que son centre tombe sur le point du serpent.
              style={{ left: `${points[index].x}%`, top: `calc(${points[index].y}% - 1.25rem)`, width: `${100 / steps.length}%` }}
            >
              <span aria-hidden="true" className="relative">
                {step.state === "current" ? <span className="absolute inset-0 rounded-full bg-red opacity-60 motion-safe:animate-ping" /> : null}
                <span
                  className={`relative grid size-10 place-items-center rounded-full border-2 text-sm font-bold ${finished ? "border-green bg-green text-black" : DOT[step.state]}`}
                >
                  {step.state === "done" ? "✓" : index + 1}
                </span>
              </span>
              <span
                className={`relative rounded bg-surface px-1 font-display text-xs whitespace-nowrap leading-tight font-bold sm:text-sm ${step.state === "current" ? "text-red" : step.state === "upcoming" ? "text-ink-muted" : ""}`}
              >
                {step.title}
                <span className="sr-only">{step.state === "done" ? " : fait" : step.state === "current" ? " : en cours" : " : à venir"}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
