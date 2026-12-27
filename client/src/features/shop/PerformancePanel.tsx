"use client";

import { type ReactNode, useState } from "react";
import { pickedUsages, type PickedUsage, USAGE_TIERS, usageLines, usageShort, usageSlug } from "./usage";
import { useUsagesQuery } from "./usageApi";
import { type CardFps, fc27, findGpu, gameLines, LEVELS, type Resolution, RESOLUTIONS, taskLines, type Verdict, VERDICTS } from "./usageData";

// L'onglet « Performances » d'un PC (27/12, demande de Mehdi) : ce qu'il fait tourner se voit directement, sans fenêtre à
// ouvrir. Pour les jeux, la résolution et les images par seconde de sa carte ; pour le reste, le niveau par tâche. Un usage à
// la fois (la pilule), pour que la carte tienne sans défiler.

// La barre pleine : la plupart des écrans de PC portable ne montrent pas plus de 144 images par seconde.
const FULL_BAR = 144;
const isGaming = (label: string) => usageSlug(label) === "gaming";
const VERDICT_LOOK: Record<Verdict, string> = { good: "text-green", fair: "text-gold", low: "text-gold", bad: "text-red-ink", unknown: "text-ink-muted" };

// Les trois résolutions disent d'un coup d'œil pour laquelle la carte est faite ; en toucher une montre ses jeux.
function Games({ card }: { card: CardFps }) {
  const [picked, setPicked] = useState<Resolution>("fhd");
  const resolution = RESOLUTIONS.find((one) => one.id === picked) ?? RESOLUTIONS[0];
  const { lines, verdict } = card[picked];
  return (
    <>
      {/* Un choix se dessine comme tous les choix du site (la pilule), pas comme les cases de chiffres en dessous. */}
      <div>
        <div role="group" aria-label="Résolution" className="segmented !w-full">
          {RESOLUTIONS.map((one) => (
            <button key={one.id} type="button" aria-pressed={one.id === picked} onClick={() => setPicked(one.id)} className="!basis-0">
              {one.label}
              <span className="sr-only">, {VERDICTS[card[one.id].verdict]}</span>
            </button>
          ))}
        </div>
        {/* Le verdict de chacune, sous son nom : on voit les trois d'un coup, sans toucher. */}
        <p aria-hidden="true" className="mt-1 grid grid-cols-3 text-center">
          {RESOLUTIONS.map((one) => (
            <span key={one.id} className={`text-sm font-bold ${VERDICT_LOOK[card[one.id].verdict]}`}>
              {VERDICTS[card[one.id].verdict]}
            </span>
          ))}
        </p>
      </div>
      {lines.length === 0 ? (
        <p className="text-center text-sm text-ink-muted">{verdict === "bad" ? "Trop juste pour jouer à cette résolution." : "Aucune mesure publiée à cette résolution."}</p>
      ) : (
        // Une ligne par jeu : son nom, la barre qui se remplit, le chiffre. Les trois colonnes sont communes à toutes les
        // lignes (subgrid), donc les barres partent et finissent au même endroit.
        <ul key={picked} className="game-rows grid grid-cols-[max-content_minmax(0,1fr)_max-content] items-center gap-x-3 gap-y-2">
          {lines.map(({ game, fps, low }, index) => (
            <li key={game} className="col-span-3 grid grid-cols-subgrid items-center">
              <span className="text-sm font-semibold">{game}</span>
              <span aria-hidden="true" className="block h-3 overflow-hidden rounded-full bg-surface-2">
                <span className="fps-fill block h-full rounded-full" style={{ width: `${Math.min(100, (fps / FULL_BAR) * 100)}%`, animationDelay: `${index * 60}ms` }} />
              </span>
              <span className="text-right font-display text-lg font-bold tabular-nums leading-tight">
                {fps} <span className="text-xs font-semibold text-ink-muted">FPS</span>
                {/* Une carte modeste : ce qu'on gagne en baissant les réglages. */}
                {low && fps < 55 ? <span className="block font-sans text-[0.7rem] font-normal text-ink-muted">{low} en bas</span> : null}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="text-center text-xs text-ink-muted">
        {resolution.size}, {resolution.settings} · moyennes mesurées par Notebookcheck
      </p>
    </>
  );
}

// La carte, sa mémoire, ce qu'EA demande pour FC 27, puis les mesures des autres jeux.
function Gaming({ written, badge }: { written: string | null; badge: ReactNode }) {
  const gpu = findGpu(written);
  const card = gameLines(written);
  const football = gpu ? fc27(gpu) : null;
  if (!written) return <p className="text-center text-sm text-ink-muted">Carte graphique non précisée.</p>;
  // La mémoire suit toujours le nom ; une carte intégrée prend la sienne sur la RAM.
  const vram = gpu ? (gpu.vram ? `${gpu.vram} Go de VRAM` : "mémoire partagée avec la RAM") : null;
  return (
    <>
      <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
        {badge}
        <span className="text-base">
          <span className="font-bold">{written.replace(/ \d+ ?(Go|GB)$/i, "")}</span>
          {vram ? <span className="text-ink-muted"> · {vram}</span> : null}
        </span>
      </p>
      {football ? (
        <p className="flex flex-wrap items-baseline justify-center gap-x-3 text-center">
          <span className="text-sm font-semibold text-ink-muted">EA SPORTS FC 27</span>
          <span className={`text-base font-bold ${football.says ? "" : "text-red-ink"}`}>{football.says ? `60 FPS en ${football.says}` : "Sous le minimum demandé"}</span>
          <span className="text-xs text-ink-muted">selon EA</span>
        </p>
      ) : null}
      {card ? <Games card={card} /> : <p className="text-center text-xs text-ink-muted">Aucune mesure de jeux publiée pour cette carte.</p>}
    </>
  );
}

// Les tâches d'un usage et leur niveau ; sans gamme choisie, ce que l'usage fait tourner en général.
function Tasks({ usage, description }: { usage: PickedUsage; description: string | null | undefined }) {
  const tasks = taskLines(usage.label, usage.tier);
  if (tasks.length === 0) {
    const lines = usageLines(description).filter((line) => line.title === "Fait tourner" || line.title === "Pour qui");
    return (
      <dl className="space-y-2 text-center text-sm">
        {lines.map((line) => (
          <div key={line.text}>
            <dt className="text-xs font-semibold text-blue-ink">{line.title}</dt>
            <dd>{line.text}</dd>
          </div>
        ))}
      </dl>
    );
  }
  return (
    <ul className="task-lines grid gap-2 sm:grid-cols-2">
      {tasks.map(({ task, level }) => (
        <li key={task} className="flex flex-col gap-1.5 rounded-xl border border-line bg-surface-2 px-3 py-2">
          <span className="flex justify-between gap-2 text-sm">
            <span className="font-semibold">{task}</span>
            <span className="text-xs text-ink-muted">{LEVELS[level]}</span>
          </span>
          <span aria-hidden="true" className="flex gap-1">
            {[1, 2, 3].map((step) => (
              <span key={step} className={`h-1.5 flex-1 rounded-full ${step <= level ? "bg-blue" : "bg-surface"}`} />
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}

function PerformancePanel({ usages, gpu, runs }: { usages: PickedUsage[]; gpu: string | null; runs?: string | null }) {
  const [picked, setPicked] = useState<string>();
  const { data } = useUsagesQuery();
  const current = usages.find((usage) => usage.label === picked) ?? usages[0];
  const tier = USAGE_TIERS.find((one) => one.slug === current?.tier);
  const gaming = Boolean(current && isGaming(current.label));
  const badge = tier ? (
    <span className="usage-badge" data-tier={tier.slug}>
      {current.label} · <span className="tier-name">{tier.label}</span>
    </span>
  ) : null;
  return (
    <div className="flex flex-col gap-2 sm:gap-3">
      {usages.length > 1 ? (
        <div role="group" aria-label="Usage" className="segmented mx-auto">
          {usages.map(({ label }) => (
            <button key={label} type="button" aria-pressed={label === current.label} onClick={() => setPicked(label)}>
              {usageShort(label)}
            </button>
          ))}
        </div>
      ) : null}
      {badge && !gaming ? <p className="text-center">{badge}</p> : null}
      {gaming ? <Gaming written={gpu} badge={badge} /> : current ? <Tasks usage={current} description={data?.find((one) => one.label === current.label)?.description} /> : null}
      {/* Le texte que le magasin a écrit pour cette version. */}
      {runs ? <p className="whitespace-pre-line text-center text-sm">{runs}</p> : null}
    </div>
  );
}

// L'onglet, pour les deux cartes (neuf et occasion) : absent quand la fiche n'a ni usage ni texte. Les jeux passent d'abord.
export function performanceTab(rows: [string, ReactNode][], runs?: string | null): { label: string; content: ReactNode }[] {
  const text = (name: string) => {
    const value = rows.find(([label]) => label === name)?.[1];
    return typeof value === "string" ? value : null;
  };
  const usages = pickedUsages(text("Usage")).toSorted((a, b) => Number(isGaming(b.label)) - Number(isGaming(a.label)));
  if (usages.length === 0 && !runs) return [];
  return [{ label: "Performances", content: <PerformancePanel usages={usages} gpu={text("Carte graphique") ?? text("Graphique intégré")} runs={runs} /> }];
}
