"use client";

import Link from "next/link";
import Logo from "@/components/ui/Logo";
import { StoreIcon } from "@/components/ui/icons";
import { homeFor } from "./access";
import AdminNav, { NavEntry } from "./AdminNav";
import { useAdminRole } from "./AdminRoleContext";

// La barre latérale du back-office (refaite le 23/12) : l'enseigne, les sections permises au rôle, la boutique en bas. Le
// nom de chaque page est toujours écrit à côté de son icône ; la barre est juste un peu plus étroite sous 1280 px. Qui est connecté est dans la barre du haut, à côté de son
// menu. Sous 1024 px, la navigation est dans la barre du bas.
export default function AdminSidebar() {
  const role = useAdminRole();
  return (
    <aside data-restart className="admin-sidebar neon-deco hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-52 lg:shrink-0 lg:flex-col lg:self-start xl:w-64">
      <div className="flex h-[4.25rem] shrink-0 items-center px-5">
        <Logo href={homeFor(role)} size="h-11 xl:h-12" />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <AdminNav />
      </div>
      <div className="shrink-0 border-t border-[var(--admin-line)] p-2.5">
        <Link href="/" className="admin-nav-link">
          <NavEntry icon={StoreIcon} label="Voir la boutique" />
        </Link>
      </div>
    </aside>
  );
}
