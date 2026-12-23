"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useHydrated } from "@/lib/useHydrated";
import { todayLabel } from "./adminIdentity";
import { useAdminRole } from "./AdminRoleContext";
import PendingBadge from "./alerts/PendingBadge";
import { usePendingDeliveries, useReservedPickups } from "./alerts/usePendingDeliveries";
import { useTradeInsQuery } from "./api/exchangeApi";
import { activeTab, sectionFor, visibleTabs } from "./navConfig";
import { isEntryPage, pageHead } from "./pageHead";
import { usePageSlots } from "./PageSlots";

// Ce que l'en-tête affiche pour la page en cours. Le tableau de bord dit bonjour et donne la date : elle n'existe qu'une
// fois la page dans le navigateur (le serveur n'a pas la même heure).
export function usePageHead(firstName: string) {
  const path = usePathname();
  const role = useAdminRole();
  const today = useHydrated() ? todayLabel(new Date()) : "";
  const head = pageHead(path, role);
  return path === "/admin" ? { ...head, title: `Bonjour ${firstName}`, hint: today } : head;
}

// Le haut de chaque page (23/12), le même partout : à quoi sert la page, ses onglets, ses boutons. Sur ordinateur, le
// titre est dans la barre du haut (AdminTopbar) : il ne reste ici qu'une rangée, onglets à gauche et boutons à droite.
export default function AdminPageHead({ firstName }: { firstName: string }) {
  const path = usePathname();
  const params = useSearchParams();
  const role = useAdminRole();
  const head = usePageHead(firstName);
  const { setActions, setTabs, setTools } = usePageSlots();
  const { count: pending } = usePendingDeliveries();
  const reservations = useReservedPickups().todo.length;
  const section = sectionFor(path, role);
  const allowed = section ? visibleTabs(section, role) : [];
  // Un seul onglet permis (le vendeur dans l'Atelier) : une rangée d'un bouton ne sert à rien.
  const tabs = allowed.length > 1 ? allowed : [];
  // Les reprises pas encore mises en vente (ni démontées) : interrogées seulement quand leur onglet est à l'écran.
  const { data: tradeIns } = useTradeInsQuery("pending", { skip: !tabs.some((tab) => tab.href === "/admin/reprises"), pollingInterval: 60_000 });
  const reprises = tradeIns?.length ?? 0;
  const current = section ? activeTab(section, path, params) : undefined;
  const Icon = head.icon;
  const Title = isEntryPage(path, role) ? "h1" : "p";

  return (
    <div data-restart className="page-head">
      <div className="page-head-title">
        <span className="page-tile" aria-hidden="true">
          <Icon size={20} />
        </span>
        <div className="min-w-0">
          <Title className="font-display text-xl leading-tight font-extrabold tracking-tight">
            {head.title}
            {/* Les lecteurs d'écran entendent aussi l'onglet affiché ; à l'œil, il est allumé juste dessous. */}
            {tabs.length > 0 && current ? <span className="sr-only"> : {current.label}</span> : null}
          </Title>
          <p className="hidden truncate text-sm text-ink-muted first-letter:uppercase sm:block">{head.hint || " "}</p>
        </div>
      </div>
      {tabs.length > 0 ? (
        <nav aria-label={section?.label} className="page-head-tabs segmented">
          {tabs.map((tab) => (
            <Link prefetch key={tab.href} href={tab.href} aria-current={current?.href === tab.href ? "page" : undefined}>
              {tab.label}
              {tab.href === "/admin/livraisons" ? <PendingBadge count={pending} /> : null}
              {tab.href === "/admin/commandes?type=pickup" ? <PendingBadge count={reservations} /> : null}
              {tab.href === "/admin/reprises" ? <PendingBadge count={reprises} label={`${reprises} reprise${reprises > 1 ? "s" : ""} à traiter`} /> : null}
            </Link>
          ))}
        </nav>
      ) : (
        <div ref={setTabs} className="page-head-tabs" />
      )}
      <div ref={setTools} className="page-head-tools" />
      <div ref={setActions} className="page-head-actions" />
    </div>
  );
}
