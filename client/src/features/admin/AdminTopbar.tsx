"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDownIcon, CloseIcon, DownloadCloudIcon, LogoutIcon, RefreshIcon, SettingsIcon, SoundIcon, StoreIcon, UserIcon } from "@/components/ui/icons";
import Logo from "@/components/ui/Logo";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { forgetAccount } from "@/features/auth/accountMemory";
import { useLogoutMutation } from "@/features/auth/authApi";
import { forgetOfflineCaches } from "@/lib/offline/serviceWorker";
import { playTestChime } from "@/lib/orderAlertSound";
import { canAccess, canEdit, homeFor } from "./access";
import { roleLabel } from "./adminIdentity";
import AdminBackButton from "./AdminBackButton";
import { usePageHead } from "./AdminPageHead";
import { useAdminHref } from "./useAdminHref";
import { useAdminRole } from "./AdminRoleContext";
import NewOrderAlert from "./alerts/NewOrderAlert";
import InstallHint from "./InstallHint";
import DownloadWindow from "./DownloadWindow";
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
  const [downloading, setDownloading] = useState(false);
  const [soundTest, setSoundTest] = useState<"ok" | "bloqué" | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const head = usePageHead(firstName);
  const menuSections = MENU_SECTIONS.filter(isVisibleTo(role));
  // La pause des commandes en ligne fait partie des Réglages : au Gérant seul (13/12).
  const canPauseOnlineOrders = canEdit(role, "/admin/reglages");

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
    <header data-restart className="admin-topbar neon-deco sticky top-0 z-40 flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:h-[4.25rem] xl:px-7">
      {/* Sur ordinateur, la barre latérale porte le logo : ici, le titre de la page affichée. */}
      <div className="flex min-w-0 items-center gap-3">
        {/* Le bouton retour (30/11) : sur toutes les pages sauf la première du rôle. */}
        <AdminBackButton />
        {/* Le logo rétrécit quand les boutons de droite prennent de la place, au lieu de passer dessous (10/12). */}
        <span className="admin-topbar-logo min-w-0 lg:hidden [&_a]:max-w-full [&_a]:shrink [&_img]:max-w-full [&_img]:object-contain [&_img]:object-left">
          <Logo href={homeFor(role)} size="h-8" />
        </span>
        {/* Le titre de la page (23/12), en grand : son nom, à quoi elle sert. Le vrai <h1> est en haut de la page
            (AdminPageHead), gardé pour les lecteurs d'écran : ici, la même chose à l'œil seulement. */}
        <div className="hidden min-w-0 lg:block" aria-hidden="true">
          <p className="truncate font-display text-xl leading-none font-extrabold tracking-tight">{head.title}</p>
          <p className="mt-0.5 truncate text-[0.8rem] leading-snug text-ink-muted first-letter:uppercase">{head.hint || " "}</p>
        </div>
      </div>
      <div className="admin-topbar-actions flex shrink-0 items-center gap-1.5 sm:gap-2">
        {/* Pendant une pause des commandes en ligne, une pastille rouge le rappelle à tout le comptoir. */}
        <OfflineSync />
        {canPauseOnlineOrders ? <OnlineOrdersSwitch variant="bar" /> : null}
        {/* Les trois boutons du poste, réunis dans une même capsule. */}
        <div className="topbar-tools">
        {/* L'application installée n'a pas de bouton « actualiser » du navigateur : celui-ci le remplace (15/12, sorti du menu). */}
        <button type="button" className="icon-btn" aria-label="Actualiser la page" title="Actualiser la page" onClick={() => window.location.reload()}>
          <RefreshIcon size={20} />
        </button>
        {/* Les nouvelles commandes, pour ceux qui les traitent : une cloche et son compteur. */}
        {canEdit(role, "/admin/commandes") ? <NewOrderAlert /> : null}
        <ThemeToggle />
        </div>
        <div ref={menuRef} className="relative">
          <button
            type="button"
            className="topbar-person"
            aria-label={`Menu de ${firstName} ${lastName}`.trim()}
            aria-expanded={open}
            aria-haspopup="menu"
            onClick={() => setOpen((value) => !value)}
          >
            <span className="admin-avatar">{open ? <CloseIcon size={18} /> : <UserIcon size={20} />}</span>
            <span className="hidden min-w-0 text-left xl:block">
              <span className="block max-w-36 truncate text-sm leading-tight font-bold">
                {firstName} {lastName}
              </span>
              <span className="block text-xs leading-tight text-ink-muted">{roleLabel(role)}</span>
            </span>
            <ChevronDownIcon size={16} className="hidden shrink-0 text-ink-muted xl:block" />
          </button>
          {open ? (
            <div
              role="menu"
              aria-label="Menu du back-office"
              className="absolute right-0 top-full z-50 mt-2 max-h-[calc(100dvh-5rem)] w-64 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl [&_[role=menuitem]]:!py-1.5 lg:[&_[role=menuitem]]:!py-1 [&_.admin-nav-title]:!mt-0 [&_.admin-nav-title]:!py-1 [&_.admin-nav-title]:!mb-0 border border-[var(--admin-line)] bg-surface p-2 shadow-xl"
            >
              {/* Qui est connecté : le nom et le rôle. */}
              <div className="flex items-center gap-3 rounded-xl bg-surface-2 px-3 py-1.5">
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
              <Link
                role="menuitem"
                href="/"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold hover:bg-surface-2"
              >
                <StoreIcon size={18} />
                Voir la boutique
              </Link>
              {canPauseOnlineOrders ? <OnlineOrdersSwitch variant="menu" onDone={() => setOpen(false)} /> : null}
              {menuSections.length > 0 || canAccess(role, SETTINGS_HREF) ? <p className="admin-nav-title">Gestion</p> : null}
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
                <Link
                  role="menuitem"
                  href={SETTINGS_HREF}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold hover:bg-surface-2"
                >
                  <SettingsIcon size={18} />
                  Réglages
                </Link>
                </>
              ) : null}
              <p className="admin-nav-title">Application</p>
              {/* Garder le back-office sur l'appareil pour travailler sans réseau. */}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  setDownloading(true);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-semibold hover:bg-surface-2"
              >
                <DownloadCloudIcon size={18} />
                Télécharger le back-office
              </button>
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
      {/* Hors du menu, qui se ferme quand la fenêtre s'ouvre. */}
      <DownloadWindow open={downloading} onClose={() => setDownloading(false)} />
    </header>
  );
}
