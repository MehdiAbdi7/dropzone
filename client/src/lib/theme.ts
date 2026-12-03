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

type Fade = { finished: Promise<unknown> };
let lastFade: Fade | null = null;

// Le changement demandé par la personne : le navigateur photographie la page, applique le thème, puis
// fond l'ancienne image dans la nouvelle (View Transitions, réglé dans base.css par `.theme-fade`).
// Sans ce support, ou si elle a demandé moins d'animations, le thème change d'un coup.
export function switchTheme(theme: Theme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (theme === currentTheme() || !document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    applyTheme(theme);
    return;
  }
  root.classList.add("theme-fade");
  const fade = document.startViewTransition(() => applyTheme(theme));
  lastFade = fade;
  // Un second clic interrompt le premier fondu : seul le dernier retire la classe.
  void fade.finished.finally(() => {
    if (lastFade === fade) root.classList.remove("theme-fade");
  });
}
