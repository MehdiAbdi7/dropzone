import { afterEach, describe, expect, it, vi } from "vitest";
import { switchTheme } from "./theme";

// Un faux navigateur : juste ce que lit switchTheme. `transition: false` imite un navigateur
// sans View Transitions, `reducedMotion` le réglage « réduire les animations ».
function fakeBrowser({ transition = true, reducedMotion = false } = {}) {
  const classes = new Set<string>();
  const root = {
    dataset: { theme: "dark" } as Record<string, string>,
    classList: { add: (name: string) => classes.add(name), remove: (name: string) => classes.delete(name) },
  };
  const finishers: Array<() => void> = [];
  const startViewTransition = vi.fn((update: () => void) => {
    update();
    return { finished: new Promise<void>((resolve) => finishers.push(resolve)) };
  });
  vi.stubGlobal("document", { documentElement: root, ...(transition ? { startViewTransition } : {}) });
  vi.stubGlobal("localStorage", { setItem: vi.fn() });
  vi.stubGlobal("matchMedia", () => ({ matches: reducedMotion }));
  // Termine la n-ième transition et laisse passer les promesses.
  const finish = async (index: number) => {
    finishers[index]();
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  return { root, classes, startViewTransition, finish };
}

afterEach(() => vi.unstubAllGlobals());

describe("switchTheme", () => {
  it("change de thème dans un fondu, marqué par une classe le temps de la transition", async () => {
    const browser = fakeBrowser();
    switchTheme("light");
    expect(browser.startViewTransition).toHaveBeenCalledOnce();
    expect(browser.root.dataset.theme).toBe("light");
    expect(browser.classes.has("theme-fade")).toBe(true);
    await browser.finish(0);
    expect(browser.classes.has("theme-fade")).toBe(false);
  });

  it("change d'un coup si le navigateur ne sait pas faire de transition", () => {
    const browser = fakeBrowser({ transition: false });
    switchTheme("light");
    expect(browser.root.dataset.theme).toBe("light");
    expect(browser.classes.size).toBe(0);
  });

  it("change d'un coup si la personne a demandé moins d'animations", () => {
    const browser = fakeBrowser({ reducedMotion: true });
    switchTheme("light");
    expect(browser.startViewTransition).not.toHaveBeenCalled();
    expect(browser.root.dataset.theme).toBe("light");
  });

  it("ne lance rien quand le thème demandé est déjà affiché", () => {
    const browser = fakeBrowser();
    switchTheme("dark");
    expect(browser.startViewTransition).not.toHaveBeenCalled();
    expect(browser.root.dataset.theme).toBe("dark");
  });

  it("garde le fondu quand un second clic arrive avant la fin du premier", async () => {
    const browser = fakeBrowser();
    switchTheme("light");
    switchTheme("dark");
    await browser.finish(0);
    expect(browser.classes.has("theme-fade")).toBe(true);
    await browser.finish(1);
    expect(browser.classes.has("theme-fade")).toBe(false);
  });
});
