"use client";

import { createContext, useContext, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { WithFooter } from "@/components/ui/DialogFooter";
import { ArrowLeftIcon, CloseIcon } from "@/components/ui/icons";
import { isOwnCloseEvent } from "./dialogEvents";

// Le retour d'une fenêtre à étapes (28/12, demande de Mehdi : toujours en haut) : le contenu annonce comment remonter,
// l'en-tête montre le bouton.
type Back = (() => void) | null;
const WindowBack = createContext<{ back: Back; announce: (back: Back) => void }>({ back: null, announce: () => {} });

export function useWindowBack(go: Back) {
  const { announce } = useContext(WindowBack);
  // La dernière action reçue, sans réannoncer à chaque rendu.
  const latest = useRef(go);
  useEffect(() => {
    latest.current = go;
  });
  const has = go !== null;
  useEffect(() => {
    if (!has) return;
    announce(() => latest.current?.());
    return () => announce(null);
  }, [has, announce]);
}

// Le cadre de toutes les fenêtres du back-office (23/12), et de celles du site (24/12, demande de Mehdi) : un tube allumé en haut, un titre et sa croix, un contenu qui défile
// seul, et le bas qui garde le bouton bleu sous le doigt. Au centre sur ordinateur, une feuille qui monte du bas sur téléphone
// (styles/admin-windows.css). L'élément natif <dialog> (showModal) gère le fond, le focus et la touche Échap.
// La même règle partout : la croix ferme, en haut ; le bouton bleu fait l'action, en bas (<DialogFooter>).
export default function Window({
  open,
  label,
  onClose,
  size = "lg",
  end,
  inlineFooter = false,
  onKeyDown,
  children,
}: {
  open: boolean;
  // Le nom lu par un lecteur d'écran.
  label: string;
  onClose: () => void;
  // « sm » : un petit formulaire ; « md » : un peu plus large ; « lg » : une liste ou une fiche.
  size?: "sm" | "md" | "lg";
  // Un bouton du bas, en plus de ceux que le contenu envoie par <DialogFooter>.
  end?: ReactNode;
  inlineFooter?: boolean;
  onKeyDown?: (event: KeyboardEvent<HTMLDialogElement>) => void;
  // <WindowHead> puis <WindowBody>. Monté seulement fenêtre ouverte : la page reste légère, et chaque ouverture repart
  // de données fraîches.
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [back, setBack] = useState<Back>(null);
  // Une fonction passée telle quelle à un `setState` serait appelée : on l'enveloppe.
  const [announce] = useState(() => (next: Back) => setBack(() => next));

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      // Seulement sa propre fermeture : celle d'une fenêtre ouverte dedans remonte jusqu'ici.
      onClose={(event) => {
        if (isOwnCloseEvent(event)) onClose();
      }}
      onKeyDown={onKeyDown}
      aria-label={label}
      className="window"
      data-size={size}
    >
      <span className="neon-tube window-tube" aria-hidden="true" />
      <WindowBack.Provider value={{ back, announce }}>
        <WithFooter inline={inlineFooter} end={open ? end : null}>
          {open ? children : null}
        </WithFooter>
      </WindowBack.Provider>
    </dialog>
  );
}

export function WindowHead({
  title,
  badge,
  sub,
  closeLabel = "Fermer",
  onClose,
  children,
}: {
  title: ReactNode;
  // À côté du titre : l'étape où en est la fiche.
  badge?: ReactNode;
  // Sous le titre, plus discret : de quoi il s'agit.
  sub?: ReactNode;
  // Le nom lu de la croix : « Annuler » quand fermer abandonne la saisie.
  closeLabel?: string;
  onClose: () => void;
  // Une zone qui ne défile pas avec le contenu (recherche, ajout).
  children?: ReactNode;
}) {
  const { back } = useContext(WindowBack);
  return (
    <header className="window-head">
      <div className="flex items-start gap-3">
        {back ? (
          <button type="button" className="window-back btn btn-primary btn-small btn-pill shrink-0" aria-label="Retour" onClick={back}>
            <ArrowLeftIcon size={22} />
            <span className="hidden sm:inline">Retour</span>
          </button>
        ) : null}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 className="window-title">{title}</h2>
            {badge}
          </div>
          {sub ? <div className="window-sub">{sub}</div> : null}
        </div>
        <button type="button" className="window-close" aria-label={closeLabel} title={closeLabel} onClick={onClose}>
          <CloseIcon />
        </button>
      </div>
      {children ? <div className="mt-3 space-y-2">{children}</div> : null}
    </header>
  );
}

export const WindowBody = ({ children }: { children: ReactNode }) => <div className="window-body">{children}</div>;
