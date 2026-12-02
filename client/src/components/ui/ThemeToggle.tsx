"use client";

import { useChooseTheme } from "@/features/auth/useChooseTheme";
import { currentTheme } from "@/lib/theme";
import { MoonIcon } from "./icons";

// Bascule entre le thème clair et le thème sombre (par défaut). Les blocs de
// marque (en-tête, hero, pied de page) restent sombres dans les deux cas.
// Le choix est gardé dans le navigateur (relu par ThemeScript au prochain chargement) et sur le compte connecté.
export default function ThemeToggle({ withLabel = false }: { withLabel?: boolean }) {
  const [choose] = useChooseTheme();
  const toggle = () => choose(currentTheme() === "dark" ? "light" : "dark");

  if (withLabel) {
    return (
      <button type="button" onClick={toggle} className="btn btn-secondary w-full justify-start">
        <MoonIcon />
        Changer de thème
      </button>
    );
  }
  return (
    <button type="button" onClick={toggle} className="icon-btn" aria-label="Changer de thème">
      <MoonIcon />
    </button>
  );
}
