import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import PageRestart from "@/components/layout/PageRestart";
import { canEdit, isBackOffice } from "@/features/admin/access";
import AdminGuard from "@/features/admin/AdminGuard";
import AdminMemoryTracker from "@/features/admin/AdminMemoryTracker";
import { AdminRoleProvider } from "@/features/admin/AdminRoleContext";
import { BackStepProvider } from "@/features/admin/BackStepContext";
import NewOrderAlert from "@/features/admin/alerts/NewOrderAlert";
import { AdminBottomNav } from "@/features/admin/AdminNav";
import AdminSidebar from "@/features/admin/AdminSidebar";
import AdminSubNav from "@/features/admin/AdminSubNav";
import AdminTopbar from "@/features/admin/AdminTopbar";
import { CashDialogProvider } from "@/features/admin/cash/CashDialogContext";
import { CostGuardProvider } from "@/features/admin/costs/CostGuard";
import InstallHint from "@/features/admin/InstallHint";
import { ReadOnlyBanner } from "@/features/admin/ReadOnly";
import { getCurrentUser } from "@/lib/serverFetch";

export const metadata: Metadata = {
  title: { default: "Back-office", template: "%s · Back-office DropZone" },
  // L'application installable du personnel (09/12) : le manifeste n'est lié que depuis le back-office, pour que la boutique
  // ne propose jamais d'installer le back-office aux clients.
  manifest: "/admin.webmanifest",
  icons: { apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "DropZone", statusBarStyle: "black" },
};

// Deuxième couche : un client connecté n'entre pas, et chaque rôle du personnel ne voit que ses pages
// (AdminGuard). La troisième, l'API, refuse de toute façon toute route que le rôle n'a pas (403).
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/connexion?suite=/admin");
  }
  if (!isBackOffice(user.role)) {
    redirect("/compte");
  }

  return (
    <AdminRoleProvider role={user.role}>
      {/* Le verrou des prix d'achat (27/11) : tout le back-office cache ce qui révèle un prix d'achat tant que le code n'est pas tapé. */}
      <CostGuardProvider>
      <CashDialogProvider>
      {/* La page annonce son étape précédente au bouton retour de la barre du haut. */}
      <BackStepProvider>
      {/* `admin-skin` (styles/admin.css) : l'habillage du back-office, sans toucher à celui de la boutique. */}
      {/* min-h-svh : sur une page courte, le fond (admin-glow) et la barre latérale vont jusqu'en bas de l'écran, pas seulement
          jusqu'à la fin du contenu (sinon un espace noir reste en bas). */}
      <div className="admin-skin flex min-h-svh flex-1 flex-col lg:flex-row">
        {/* Sur ordinateur, la barre latérale (logo, sections permises au rôle, qui est connecté) reste en place
            pendant le défilement. Sur téléphone et tablette, la navigation est dans la barre du bas. */}
        <AdminSidebar firstName={user.firstName} lastName={user.lastName} />
        <div className="flex min-w-0 flex-1 flex-col">
          {/* La barre du haut (titre de la section, boutique, thème, avatar) reste collée en haut. */}
          <AdminTopbar firstName={user.firstName} lastName={user.lastName} />
          {/* pb-28 sous lg : la barre du bas ne cache pas la fin de la page. */}
          <main id="contenu" className="min-w-0 flex-1 p-4 pb-28 sm:p-6 sm:pb-28 lg:p-8 admin-glow">
            {/* L'alerte des nouvelles commandes (son et bannière), sur toutes les pages du back-office. Dans
                le contenu, collée sous la barre du haut quand on défile : à l'ouverture de la page, la
                barre du haut est plus bas que 0 (le bandeau « démo » est au-dessus), donc une alerte
                fixée en pixels passait dessous. Réservée à ceux qui traitent les commandes. */}
            {canEdit(user.role, "/admin/commandes") ? <NewOrderAlert /> : null}
            {/* useSearchParams exige un Suspense : les onglets se lisent côté navigateur. */}
            <Suspense>
              <AdminSubNav />
              {/* Note la page en cours comme la dernière de sa section, pour les liens de la navigation (adminMemory.ts). */}
              <AdminMemoryTracker />
            </Suspense>
            {/* Propose d'installer l'application sur l'écran d'accueil, tant qu'elle ne l'est pas. */}
            <InstallHint />
            {/* Sur une page que ce rôle regarde sans la modifier, un bandeau le dit. */}
            <ReadOnlyBanner />
            {/* Une page fermée à ce rôle renvoie sur le tableau de bord. */}
            <PageRestart>
              <AdminGuard>{children}</AdminGuard>
            </PageRestart>
          </main>
          <AdminBottomNav />
        </div>
      </div>
      </BackStepProvider>
      </CashDialogProvider>
      </CostGuardProvider>
    </AdminRoleProvider>
  );
}
