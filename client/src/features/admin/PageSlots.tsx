"use client";

import Link from "next/link";
import { createContext, useContext, useState, type ComponentType, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useHydrated } from "@/lib/useHydrated";

// L'en-tête (AdminPageHead) est dans la mise en page, mais c'est la page qui connaît ses boutons : elle les écrit avec
// `<PageActions>`, et un portail les affiche dans l'en-tête. Le code reste dans la page, avec son état ; seul l'endroit
// où il s'affiche change. `<PageTabs>` fait pareil pour des onglets propres à une page (les gestes du Comptoir), `<PageTools>`
// pour la recherche et le tri : sur un grand écran, tout tient sur la même rangée.
type Slots = {
  actions: HTMLElement | null;
  tabs: HTMLElement | null;
  tools: HTMLElement | null;
  setActions: (element: HTMLElement | null) => void;
  setTabs: (element: HTMLElement | null) => void;
  setTools: (element: HTMLElement | null) => void;
};

const SlotsContext = createContext<Slots>({ actions: null, tabs: null, tools: null, setActions: () => {}, setTabs: () => {}, setTools: () => {} });

export function PageSlotsProvider({ children }: { children: ReactNode }) {
  const [actions, setActions] = useState<HTMLElement | null>(null);
  const [tabs, setTabs] = useState<HTMLElement | null>(null);
  const [tools, setTools] = useState<HTMLElement | null>(null);
  return <SlotsContext.Provider value={{ actions, tabs, tools, setActions, setTabs, setTools }}>{children}</SlotsContext.Provider>;
}

export const usePageSlots = () => useContext(SlotsContext);

// Jamais pendant l'hydratation : une page sous <Suspense> s'hydrate parfois après l'en-tête, donc avec l'emplacement déjà
// connu. React chercherait alors le contenu du portail dans le HTML du serveur, qui ne l'a pas (erreur 418).
function Slot({ target, children }: { target: HTMLElement | null; children: ReactNode }) {
  const hydrated = useHydrated();
  return hydrated && target ? createPortal(children, target) : null;
}

export function PageActions({ children }: { children: ReactNode }) {
  return <Slot target={usePageSlots().actions}>{children}</Slot>;
}

export function PageTabs({ children }: { children: ReactNode }) {
  return <Slot target={usePageSlots().tabs}>{children}</Slot>;
}

export function PageTools({ children }: { children: ReactNode }) {
  return (
    <Slot target={usePageSlots().tools}>
      <div className="tools">{children}</div>
    </Slot>
  );
}

// Un bouton de l'en-tête. Le principal est bleu et garde un mot à côté de son icône ; les autres ne montrent que leur
// icône sur téléphone, où la place manque (le nom complet reste lu par les lecteurs d'écran et au survol).
export function HeadButton({
  icon: Icon,
  label,
  short,
  primary = false,
  href,
  newTab = false,
  onClick,
  disabled,
}: {
  icon: ComponentType<{ size?: number; className?: string }>;
  label: string;
  short?: string;
  primary?: boolean;
  href?: string;
  // Le lien quitte le back-office (la boutique) : il s'ouvre à côté.
  newTab?: boolean;
  onClick?: () => void;
  disabled?: boolean;
}) {
  const className = `btn ${primary ? "btn-primary btn-calm" : "btn-secondary"} head-btn`;
  const content = (
    <>
      <Icon size={18} className="shrink-0" />
      {primary ? <span className="sm:hidden">{short ?? label}</span> : null}
      <span className="hidden sm:inline">{label}</span>
    </>
  );
  return href ? (
    <Link href={href} className={className} aria-label={label} title={label} target={newTab ? "_blank" : undefined}>
      {content}
    </Link>
  ) : (
    <button type="button" className={className} aria-label={label} title={label} onClick={onClick} disabled={disabled}>
      {content}
    </button>
  );
}
