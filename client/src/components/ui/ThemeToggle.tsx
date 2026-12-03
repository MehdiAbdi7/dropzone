"use client";

import { useChooseTheme } from "@/features/auth/useChooseTheme";
import { currentTheme } from "@/lib/theme";
import { MoonIcon, SunIcon } from "./icons";

// Bascule entre le thème clair et le thème sombre (par défaut). Les blocs de
// marque (en-tête, hero, pied de page) restent sombres dans les deux cas.
// Le choix est gardé dans le navigateur (relu par ThemeScript au prochain chargement) et sur le compte connecté.
export default function ThemeToggle({ withLabel = false }: { withLabel?: boolean }) {
  const [choose] = useChooseTheme();
  const toggle = () => choose(currentTheme() === "dark" ? "light" : "dark");

  // L'icône montre le thème vers lequel on bascule : le soleil en sombre, la lune en clair.
  // Les deux sont dans la page et le CSS choisit d'après <html data-theme>, posé avant React par
  // ThemeScript : pas d'état à tenir, donc ni erreur d'hydratation ni mauvaise icône au chargement.
  const icons = (
    <span className="theme-icons">
      <SunIcon className="theme-icon-sun" />
      <MoonIcon className="theme-icon-moon" />
    </span>
  );

  if (withLabel) {
    return (
      <button type="button" onClick={toggle} className="btn btn-secondary w-full justify-start">
        {icons}
        Changer de thème
      </button>
    );
  }
  return (
    <button type="button" onClick={toggle} className="icon-btn" aria-label="Changer de thème">
      {icons}
    </button>
  );
}
