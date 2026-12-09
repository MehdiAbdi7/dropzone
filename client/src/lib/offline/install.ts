// L'installation du back-office sur l'écran d'accueil du téléphone (ou le bureau de l'ordinateur), 09/12.
// Chrome et Edge préviennent par un événement (`beforeinstallprompt`) qu'on peut installer, et laissent le site ouvrir la
// fenêtre d'installation d'un clic. Il part UNE fois, tôt : on l'attrape dès le chargement de ce fichier et on le garde.
// Safari (iPhone, iPad) n'en a pas : l'installation y passe par le menu Partager, et on ne peut qu'expliquer les étapes.
type InstallEvent = Event & { prompt: () => Promise<void> };

let deferred: InstallEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

if (typeof window !== "undefined") {
  // L'événement a pu partir avant ce fichier : un petit script du layout admin (app/admin/layout.tsx) l'a gardé.
  const early = (window as Window & { __installEvent?: InstallEvent }).__installEvent;
  if (early) deferred = early;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferred = event as InstallEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    notify();
  });
}

export const subscribeInstall = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// Vrai quand le navigateur permet d'installer d'un clic.
export const canInstallNow = () => deferred !== null;

// Vrai quand le site est déjà ouvert par son icône (plein écran).
export const isInstalled = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

// Les étapes à suivre à la main quand le navigateur ne propose pas l'installation d'un clic.
export function manualSteps(userAgent: string): string {
  if (/iPhone|iPad|iPod/.test(userAgent)) {
    return "Dans Safari (pas dans Chrome), touche le bouton Partager, puis « Sur l'écran d'accueil », puis « Ajouter ».";
  }
  if (/Android/.test(userAgent)) {
    return "Dans Chrome, ouvre le menu ⋮ en haut à droite, puis « Installer l'application » ou « Ajouter à l'écran d'accueil ».";
  }
  return "Dans Chrome ou Edge, clique sur l'icône d'installation à droite de la barre d'adresse, ou ouvre le menu ⋮ puis « Installer DropZone ».";
}

// Lance l'installation. « done » : la fenêtre du navigateur s'est ouverte ; « manual » : il faut suivre `manualSteps`.
export async function install(): Promise<"done" | "manual"> {
  if (!deferred) return "manual";
  const event = deferred;
  deferred = null;
  notify();
  await event.prompt();
  return "done";
}
