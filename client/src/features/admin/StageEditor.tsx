"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Stand } from "@/components/ui/StandPhoto";
import { StageDecor, StageItem, boxStyle } from "@/features/home/DeviceStage";
import PhotoConsole from "./PhotoConsole";
import ProductImage from "@/components/ui/ProductImage";
import { standStyle } from "@/features/categories/art";
import { clampBox, moveBox, reorder, resizeBox, slotLabel, type Box, type StageDevice } from "@/features/home/stageLayout";
import { errorMessage } from "@/lib/errors";
import { useSaveStageLayoutMutation } from "@/features/admin/api/stageApi";

type Drag = { slot: string; mode: "move" | "resize"; startX: number; startY: number; start: Box };

// Au-dessus de toutes les photos (leur `z` reste sous 50) : le contour et le rond de taille de la photo choisie.
const HANDLES_Z = 60;

// L'éditeur du socle (06/11, idée de Mehdi) : on attrape une photo à la souris ou au doigt
// pour la poser où on veut, la poignée du coin (ou le curseur) change sa taille, et deux
// boutons la mettent devant ou derrière les autres. Rien n'est écrit avant « Enregistrer ».
// Sous le socle, la console (18/12) : la photo se choisit dans sa rangée de vignettes, même cachée derrière une autre,
// puis se règle au pavé de précision ou aux valeurs exactes (position, taille, devant ou derrière).
//
// Pointer Events : le même code pour la souris, le doigt et le stylet. `setPointerCapture`
// garde le glissement sur la photo même si le pointeur sort du cadre. Au doigt (31/12, remarque de Mehdi : la fenêtre
// défilait mal), on touche une photo pour la choisir, puis on la glisse : seule la photo choisie retient le doigt
// (`touch-none`), partout ailleurs la fenêtre défile. Aucune n'est choisie à l'ouverture. Les distances sont converties
// en % du cadre : la disposition reste juste à toutes les tailles d'écran.
export default function StageEditor({
  stage,
  devices,
  fixed,
  decor = true,
  stand = false,
  nameOf = slotLabel,
}: {
  // « hero » ou « deal » (l'accueil), ou « category-<id> » (11/11 : la composition d'une catégorie).
  stage: string;
  // Les photos du gérant, déplaçables (emplacements nommés et en plus).
  devices: StageDevice[];
  // Les dessins des emplacements vides (bandeau des affaires) : visibles, pas déplaçables.
  fixed: StageDevice[];
  // Le décor néon du socle de l'accueil. Une catégorie n'en a pas : son cadre est uni.
  decor?: boolean;
  // Le socle prédéfini des catégories (12/12) : dessiné à sa place fixe, sous les photos, pour les poser dessus.
  stand?: boolean;
  // Le nom d'une photo dans l'éditeur (« Article en plus 2 » sur l'accueil, « Photo 2 » sur une catégorie).
  nameOf?: (slot: string, customLabel?: string | null) => string;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const initial = Object.fromEntries(devices.map((device) => [device.slot, device.box]));
  const [boxes, setBoxes] = useState<Record<string, Box>>(initial);
  const [selected, setSelected] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [save, saveState] = useSaveStageLayoutMutation();
  const [saved, setSaved] = useState(false);
  const changed = JSON.stringify(boxes) !== JSON.stringify(initial);

  const update = (slot: string, box: Box) => {
    setBoxes((current) => ({ ...current, [slot]: box }));
    setSaved(false);
  };

  // Un glissement : la distance parcourue, en % de la largeur et de la hauteur du cadre.
  function onPointerMove(event: PointerEvent) {
    const rect = frame.current?.getBoundingClientRect();
    if (!drag || !rect) return;
    const dx = ((event.clientX - drag.startX) / rect.width) * 100;
    const dy = (-(event.clientY - drag.startY) / rect.height) * 100;
    // La poignée du coin : la photo grandit des deux côtés, d'où le double de la distance.
    update(drag.slot, drag.mode === "move" ? moveBox(drag.start, dx, dy) : resizeBox(drag.start, drag.start.w + dx * 2));
  }

  function startDrag(event: PointerEvent, slot: string, mode: Drag["mode"]) {
    // Un doigt sur une photo pas encore choisie : peut-être un défilement. C'est le toucher (onClick) qui la choisit.
    if (event.pointerType === "touch" && slot !== selected) return;
    event.preventDefault();
    event.stopPropagation();
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    setSelected(slot);
    setDrag({ slot, mode, startX: event.clientX, startY: event.clientY, start: boxes[slot] });
  }

  // Au clavier : flèches pour déplacer (Maj : plus vite), + et − pour la taille.
  function onKeyDown(event: KeyboardEvent, slot: string) {
    const step = event.shiftKey ? 5 : 1;
    const box = boxes[slot];
    const moves: Record<string, () => Box> = {
      ArrowLeft: () => moveBox(box, -step, 0),
      ArrowRight: () => moveBox(box, step, 0),
      ArrowUp: () => moveBox(box, 0, step),
      ArrowDown: () => moveBox(box, 0, -step),
      "+": () => resizeBox(box, box.w + step),
      "-": () => resizeBox(box, box.w - step),
    };
    if (moves[event.key]) {
      event.preventDefault();
      update(slot, moves[event.key]());
    }
  }

  async function onSave(reset = false) {
    try {
      const slots = devices.map(({ slot }) =>
        reset ? { slot, x: null, y: null, w: null, z: null } : { slot, ...clampBox(boxes[slot]) },
      );
      await save({ stage, slots }).unwrap();
      setSaved(true);
    } catch {
      // Le message s'affiche sous les boutons.
    }
  }

  const current = selected ? boxes[selected] : null;

  return (
    <div className="space-y-3">
      <div
        ref={frame}
        className={`stage isolate select-none ${decor ? "" : "rounded-xl border border-dashed border-line bg-surface"}`}
        onPointerMove={onPointerMove}
        onPointerUp={() => setDrag(null)}
        onPointerCancel={() => setDrag(null)}
      >
        {decor ? <StageDecor id={`editor-${stage}`} /> : null}
        {stand ? (
          <div aria-hidden="true" className="category-stand" style={standStyle}>
            <Stand />
          </div>
        ) : null}
        {fixed.map((device) => (
          <div key={device.slot} className="opacity-40">
            <StageItem device={device} />
          </div>
        ))}
        {devices.map(({ slot, src }) => {
          const box = boxes[slot];
          const active = slot === selected;
          return (
            <button
              key={slot}
              type="button"
              aria-label={`${nameOf(slot, devices.find((device) => device.slot === slot)?.label)} : glisser pour déplacer, flèches du clavier, + et − pour la taille`}
              aria-pressed={active}
              className={`stage-item cursor-grab rounded-lg outline-offset-2 hover:outline-1 hover:outline-dashed hover:outline-white/50 [&_img]:pointer-events-none ${
                drag?.slot === slot ? "cursor-grabbing" : ""
              } ${active ? "touch-none" : ""}`}
              style={boxStyle(box)}
              onPointerDown={(event) => startDrag(event, slot, "move")}
              onClick={() => setSelected(slot)}
              onFocus={() => setSelected(slot)}
              onKeyDown={(event) => onKeyDown(event, slot)}
            >
              <StageItem device={{ slot, src, box: { x: 0, y: 0, w: 100, z: 0 } }} />
            </button>
          );
        })}
        {selected && boxes[selected] ? (
          // La case de la photo choisie, redessinée devant : son contour et son rond de taille restent visibles
          // et attrapables même quand elle est derrière une autre.
          <div className="pointer-events-none absolute aspect-square" style={{ ...boxStyle(boxes[selected]), zIndex: HANDLES_Z }}>
            <span aria-hidden="true" className="absolute inset-0 rounded-lg outline-2 outline-offset-2 outline-dashed outline-blue" />
            {/* La poignée du coin : tirer vers la droite agrandit, vers la gauche réduit. */}
            <span
              aria-hidden="true"
              className="pointer-events-auto absolute touch-none -right-2.5 -top-2.5 size-6 cursor-nesw-resize rounded-full border-2 border-white bg-blue shadow"
              onPointerDown={(event) => startDrag(event, selected, "resize")}
            />
          </div>
        ) : null}
      </div>

      {devices.length === 0 ? (
        <p className="text-sm text-ink-muted">Envoie une photo dans un emplacement pour pouvoir la placer.</p>
      ) : (
        // `relative` : devant le reflet du socle.
        <div className="relative space-y-3 rounded-xl bg-surface-2 p-3">
          <ul className="flex flex-wrap gap-1.5" aria-label="Choisir une photo">
            {devices.map(({ slot, src, label }) => (
              <li key={slot}>
                <button
                  type="button"
                  title={nameOf(slot, label)}
                  aria-label={`Choisir : ${nameOf(slot, label)}`}
                  aria-pressed={slot === selected}
                  className={`relative block size-12 cursor-pointer [&_img]:p-1 overflow-hidden rounded-lg border-2 bg-surface ${
                    slot === selected ? "border-blue" : "border-line"
                  }`}
                  onClick={() => setSelected(slot)}
                >
                  <ProductImage offline src={src} alt="" sizes="112px" />
                </button>
              </li>
            ))}
          </ul>
          {selected && current ? (
            <PhotoConsole
              name={nameOf(selected, devices.find((device) => device.slot === selected)?.label)}
              box={current}
              onChange={(box) => update(selected, box)}
              onOrder={(to) => {
                setBoxes((now) => reorder(now, selected, to));
                setSaved(false);
              }}
            />
          ) : (
            <p className="text-sm text-ink-muted">Touchez une photo pour la choisir.</p>
          )}
          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
            <button
              type="button"
              className="btn btn-primary btn-small"
              disabled={!changed || saveState.isLoading}
              onClick={() => onSave()}
            >
              {saveState.isLoading ? "Enregistrement…" : "Enregistrer la disposition"}
            </button>
            <button type="button" className="btn btn-outline btn-small" disabled={!changed} onClick={() => setBoxes(initial)}>
              Annuler les changements
            </button>
            <button type="button" className="btn btn-outline btn-small" disabled={saveState.isLoading} onClick={() => onSave(true)}>
              Tout remettre au départ
            </button>
            {saved && !changed ? (
              <span role="status" className="text-sm font-semibold text-blue-ink">
                Enregistré, visible sur le site.
              </span>
            ) : null}
          </div>
          {saveState.error ? <p className="field-error">{errorMessage(saveState.error)}</p> : null}
        </div>
      )}
    </div>
  );
}
