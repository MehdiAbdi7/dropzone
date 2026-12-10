"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CashIcon, ClipboardCheckIcon, CloseIcon, LogoutIcon, RefreshIcon, SoundIcon, StoreIcon, UserIcon } from "@/components/ui/icons";
import Logo from "@/components/ui/Logo";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { forgetAccount } from "@/features/auth/accountMemory";
import { useLogoutMutation } from "@/features/auth/authApi";
import { forgetOfflineCaches } from "@/lib/offline/serviceWorker";
import { playTestChime } from "@/lib/orderAlertSound";
import { useHydrated } from "@/lib/useHydrated";
import { canAccess, canEdit, homeFor } from "./access";
import { useCashTodayQuery } from "./api/cashApi";
import { useCashDialog } from "./cash/CashDialogContext";
import { uncountedDays } from "./cash/uncounted";
import { roleLabel, todayLabel } from "./adminIdentity";
import AdminBackButton from "./AdminBackButton";
import { useAdminHref } from "./useAdminHref";
import { useAdminRole } from "./AdminRoleContext";
import NewOrderAlert from "./alerts/NewOrderAlert";
import InstallHint from "./InstallHint";
import DownloadItem from "./DownloadItem";
import OfflineSync from "./OfflineSync";
import OnlineOrdersSwitch from "./OnlineOrdersSwitch";
import { ACCOUNT_HREF, MENU_SECTIONS, SETTINGS_HREF, isVisibleTo, sectionFor } from "./navConfig";

// La barre du haut du back-office (14/11, refaite le 19/11, à la marque le 03/12) : translucide, elle porte le titre de la section
// affichée (le logo, sur téléphone, où il n'y a pas de barre latérale), la cloche des nouvelles commandes, le thème
// et l'avatar de la personne connectée, qui ouvre le menu : la Caisse, la boutique, les pages hors du travail de tous
// les jours, les réglages et la déconnexion.
export default function AdminTopbar({ firstName, lastName }: { firstName: string; lastName: string }) {
  const router = useRouter();
  const pathname = usePathname();
  // Les liens du menu ☰ mènent à la dernière page vue de chaque section (adminMemory.ts).
  const hrefFor = useAdminHref(sectionFor(pathname)?.key);
  const role = useAdminRole();
  const [logout] = useLogoutMutation();
  const [open, setOpen] = useState(false);
  const [soundTest, setSoundTest] = useState<"ok" | "bloqué" | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  // La date n'existe qu'une fois la page montée dans le navigateur (le serveur n'a pas la même heure).
  const today = useHydrated() ? todayLabel(new Date()) : "";
  const { openCash } = useCashDialog();
  // La pastille de la Caisse : une journée oubliée attend son comptage. Relue toutes les 5 minutes.
  const hasCash = canAccess(role, "/admin/caisse");
  const toCount = uncountedDays(useCashTodayQuery(undefined, { skip: !hasCash, pollingInterval: 300_000 }).data);
  const cashLabel = toCount > 0 ? `Caisse, ${toCount} journée${toCount > 1 ? "s" : ""} à compter` : "Caisse";
  const menuSections = MENU_SECTIONS.filter(isVisibleTo(role));
  // La pause des commandes en ligne (09/12) : tout le comptoir, pas le technicien (comme la route du serveur : vendeur et au-dessus).
  const canPauseOnlineOrders = canEdit(role, "/admin/caisse");

  useEffect(() => {
    if (!open) return;
    // mousedown et non click : le menu se ferme AVANT que le clic n'atteigne l'élément visé.
    const onPointer = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function onLogout() {
    await logout();
    forgetAccount();
    await forgetOfflineCaches();
    router.push("/connexion");
    router.refresh();
  }

  return (
    <header data-restart className="admin-topbar neon-deco sticky top-0 z-40 flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
      {/* Sur ordinateur, la barre latérale porte le logo : ici, un bonjour et la date du jour (la page affiche déjà son
          propre titre). La date se pose après l'affichage : le serveur et le navigateur n'ont pas la même heure. */}
      <div className="flex min-w-0 items-center gap-3">
        {/* Le bouton retour (30/11) : sur toutes les pages sauf la première du rôle. */}
        <AdminBackButton />
        {/* Le logo rétrécit quand les boutons de droite prennent de la place, au lieu de passer dessous (10/12). */}
        <span className="admin-topbar-logo min-w-0 lg:hidden [&_a]:max-w-full [&_a]:shrink [&_img]:max-w-full [&_img]:object-contain [&_img]:object-left">
          <Logo href={homeFor(role)} size="h-8" />
        </span>
        <div className="hidden min-h-10 min-w-0 lg:block">
          <p className="truncate font-display text-lg leading-tight font-extrabold tracking-tight">Bonjour {firstName}</p>
          <p className="truncate text-sm text-ink-muted first-letter:uppercase">{today || " "}</p>
        </div>
      </div>
      <div className="admin-topbar-actions flex shrink-0 items-center gap-1.5 sm:gap-2">
        {/* Pendant une pause des commandes en ligne, une pastille rouge le rappelle à tout le comptoir. */}
        <OfflineSync />
        {canPauseOnlineOrders ? <OnlineOrdersSwitch variant="bar" /> : null}
        {/* Les nouvelles commandes, pour ceux qui les traitent : une cloche et son compteur. */}
        {canEdit(role, "/admin/commandes") ? <NewOrderAlert /> : null}
        <ThemeToggle />
        <div ref={menuRef} className="relative">
          <button
            type="button"
            className="admin-avatar relative cursor-pointer transition-transform hover:scale-105"
            aria-label={`Menu de ${firstName} ${lastName}`.trim() + (toCount > 0 ? ` (${cashLabel})` : "")}
            aria-expanded={open}
            aria-haspopup="menu"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <CloseIcon size={18} /> : <UserIcon size={20} />}
            {/* Une journée de caisse oubliée : la Caisse est dans ce menu, sa pastille se voit d'ici. */}
            {toCount > 0 && !open ? (
              <span aria-hidden="true" className="icon-btn__badge">
                {toCount}
              </span>
            ) : null}
          </button>
          {open ? (
            <div
              role="menu"
              aria-label="Menu du back-office"
              className="absolute right-0 top-full z-50 mt-2 max-h-[calc(100dvh-5rem)] w-72 max-w-[calc(100vw-2rem)] space-y-1 overflow-y-auto rounded-2xl max-lg:fixed max-lg:inset-x-3 max-lg:top-[4.25rem] max-lg:grid max-lg:w-auto max-lg:max-w-none max-lg:grid-cols-2 max-lg:gap-1 max-lg:space-y-0 max-lg:[&>*]:min-w-0 max-lg:[&>*]:!px-2 max-lg:[&>*]:!text-xs max-lg:[&>.admin-nav-title]:hidden max-lg:[&>:first-child]:col-span-2 lg:w-[36rem] lg:columns-2 lg:gap-2 lg:[&>*]:break-inside-avoid border border-[var(--admin-line)] bg-surface p-2 shadow-xl"
            >
              {/* Qui est connecté : le nom et le rôle. */}
              <div className="flex items-center gap-3 rounded-xl bg-surface-2 px-3 py-2.5">
                <span className="admin-avatar" aria-hidden="true">
                  <UserIcon size={20} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold">
                    {firstName} {lastName}
                  </span>
                  <span className="block truncate text-xs text-ink-muted">{roleLabel(role)}</span>
                </span>
              </div>
              <p className="admin-nav-title">Boutique</p>
              {/* La Caisse, pour ceux qui y ont droit (le technicien non) : une fenêtre, pas une page. */}
              {hasCash ? (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    openCash();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-semibold hover:bg-surface-2"
                >
                  <CashIcon size={18} />
                  Caisse
                  {toCount > 0 ? <span className="ml-auto rounded-full bg-red px-2 text-xs font-bold text-white">{toCount} à compter</span> : null}
                </button>
              ) : null}
              <Link
                role="menuitem"
                href="/"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold hover:bg-surface-2"
              >
                <StoreIcon size={18} />
                Voir la boutique
              </Link>
              {menuSections.map(({ key, href, label, icon: SectionIcon }) => (
                <Link
                  key={key}
                  role="menuitem"
                  href={hrefFor({ key, href })}
                  aria-current={sectionFor(pathname)?.key === key ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold hover:bg-surface-2"
                >
                  <SectionIcon size={18} />
                  {label}
                </Link>
              ))}
              {canAccess(role, SETTINGS_HREF) ? (
                <>
                <p className="admin-nav-title">Réglages</p>
                <Link
                  role="menuitem"
                  href={SETTINGS_HREF}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold hover:bg-surface-2"
                >
                  <ClipboardCheckIcon size={18} />
                  Réglages (horaires, facture)
                </Link>
                </>
              ) : null}
              {canPauseOnlineOrders ? <OnlineOrdersSwitch variant="menu" onDone={() => setOpen(false)} /> : null}
              {/* Le navigateur n'autorise le son qu'après un geste : ce bouton le débloque et le fait entendre.
                  Les alertes sont celles des commandes : seuls ceux qui les traitent en reçoivent. */}
              {canEdit(role, "/admin/commandes") ? (
                <button
                  type="button"
                  role="menuitem"
                  onClick={async () => setSoundTest((await playTestChime()) ? "ok" : "bloqué")}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-semibold hover:bg-surface-2"
                >
                  <SoundIcon size={18} />
                  Tester le son des alertes
                  <span className="ml-auto text-xs font-normal text-ink-muted">
                    {soundTest === "ok" ? "Entendu ?" : soundTest === "bloqué" ? "Son bloqué" : ""}
                  </span>
                </button>
              ) : null}
              {/* Tout garder sur l'appareil pour travailler sans réseau : un bouton, et où il en est. */}
              <DownloadItem />
              {/* L'application installée n'a pas de bouton « actualiser » du navigateur : celui-ci le remplace. */}
              <button
                type="button"
                role="menuitem"
                onClick={() => window.location.reload()}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-semibold hover:bg-surface-2"
              >
                <RefreshIcon size={18} />
                Actualiser la page
              </button>
              <InstallHint onDone={() => setOpen(false)} />
              <p className="admin-nav-title">Mon compte</p>
              <Link
                role="menuitem"
                href={ACCOUNT_HREF}
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold hover:bg-surface-2"
              >
                <UserIcon size={18} />
                {role === "admin" ? "Email et mot de passe" : "Email"}
              </Link>
              <button
                type="button"
                role="menuitem"
                onClick={onLogout}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-semibold text-red hover:bg-surface-2"
              >
                <LogoutIcon size={18} />
                Déconnexion
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
