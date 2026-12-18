import { useRef, type PointerEvent } from "react";
import { moveBox, resizeBox, type Box } from "@/features/home/stageLayout";

// La largeur du pavé vaut ce pourcentage de la largeur du cadre : le doigt fait 5 fois plus de chemin que la photo.
const PAD_RANGE = 20;

// La console de la photo choisie (18/12, demande de Mehdi : contrôler parfaitement sa position). Un pavé de précision,
// comme un pavé tactile, loin de la photo pour que le doigt ne la cache pas ; et les trois valeurs, à taper au dixième.
export default function PhotoConsole({
  name,
  box,
  onChange,
  onOrder,
}: {
  name: string;
  box: Box;
  onChange: (box: Box) => void;
  onOrder: (to: "front" | "back") => void;
}) {
  // La place au début du glissement : on repart d'elle à chaque mouvement, pour que les arrondis ne se cumulent pas.
  const drag = useRef<{ x: number; y: number; start: Box } | null>(null);

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, start: box };
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    const scale = PAD_RANGE / event.currentTarget.getBoundingClientRect().width;
    const { x, y, start } = drag.current;
    onChange(moveBox(start, (event.clientX - x) * scale, (y - event.clientY) * scale));
  }

  const stop = () => {
    drag.current = null;
  };

  return (
    <div className="space-y-3">
      <p className="text-sm font-semibold">{name}</p>
      <div
        aria-hidden="true"
        className="flex h-32 cursor-move touch-none select-none items-center justify-center rounded-xl border border-dashed border-blue bg-surface px-4 text-center text-sm text-ink-muted"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={stop}
        onPointerCancel={stop}
      >
        Glisse ici pour placer la photo au plus juste
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Value label="Depuis la gauche" value={box.x} onCommit={(x) => onChange(moveBox(box, x - box.x, 0))} />
        <Value label="Hauteur" value={box.y} onCommit={(y) => onChange(moveBox(box, 0, y - box.y))} />
        <Value label="Taille" value={box.w} onCommit={(w) => onChange(resizeBox(box, w))} />
      </div>
      <input
        type="range"
        aria-label="Taille"
        min={8}
        max={80}
        step={0.1}
        value={box.w}
        className="w-full"
        onChange={(event) => onChange(resizeBox(box, Number(event.target.value)))}
      />
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-secondary btn-small" onClick={() => onChange(moveBox(box, (100 - box.w) / 2 - box.x, 0))}>
          Centrer
        </button>
        <button type="button" className="btn btn-secondary btn-small" onClick={() => onOrder("front")}>
          Mettre devant
        </button>
        <button type="button" className="btn btn-secondary btn-small" onClick={() => onOrder("back")}>
          Mettre derrière
        </button>
      </div>
    </div>
  );
}

// Une valeur en % du cadre. Elle est prise en quittant le champ ou avec Entrée, pas à chaque chiffre : « 1 » puis « 5 »
// serait ramené à la taille minimale avant d'arriver à 15. `key` : le champ reprend la valeur dès qu'elle change.
function Value({ label, value, onCommit }: { label: string; value: number; onCommit: (value: number) => void }) {
  const commit = (input: HTMLInputElement) => {
    if (input.value !== "" && Number(input.value) !== value) {
      onCommit(Number(input.value));
    }
  };

  return (
    <label className="flex flex-col justify-between gap-1 text-xs text-ink-muted">
      {label}
      <input
        key={value}
        type="number"
        inputMode="decimal"
        step={0.1}
        defaultValue={value}
        className="input w-full min-w-0 tabular-nums"
        onBlur={(event) => commit(event.currentTarget)}
        onKeyDown={(event) => event.key === "Enter" && commit(event.currentTarget)}
      />
    </label>
  );
}
