export type Theme = "light" | "dark";

// Le thème affiché, et sa copie dans le navigateur, relue avant l'affichage par ThemeScript (pas de flash).
export function applyTheme(theme: Theme) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem("theme", theme);
  } catch {
    // Stockage indisponible : le thème change seulement pour cette page.
  }
}

export function currentTheme(): Theme {
  return typeof document !== "undefined" && document.documentElement.dataset.theme === "light" ? "light" : "dark";
}
