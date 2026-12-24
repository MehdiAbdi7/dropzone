// La mémoire de la boutique (02/12, demande de Mehdi) : quand on quitte la boutique (accueil, panier, suivi…) puis qu'on
// clique sur « Boutique », on revient à la dernière page de la boutique vue, avec ses choix (couleur, état, offres : tout
// est dans l'adresse), au lieu de repartir de zéro. Le bouton « Recommencer » du parcours efface cette mémoire.
//
// Pourquoi `sessionStorage` : la mémoire dure tant que l'onglet reste ouvert, pas plus. Un `localStorage` ramènerait parfois
// le client, des jours plus tard, sur une page qui n'existe plus (produit vendu). Chaque lecture et chaque écriture est dans
// un try/catch : navigation privée ou stockage bloqué, la boutique marche comme avant (lien vers /boutique).

export const BOUTIQUE_HOME = "/boutique";

const STORAGE_KEY = "dz-boutique-derniere-page";
// Prévient les composants de la même page (le menu, la barre du bas) : l'événement `storage` du navigateur ne part que
// vers les AUTRES onglets.
const CHANGE_EVENT = "dz-boutique-memoire";

// Les pages dont on se souvient : la boutique et tout ce qui est dessous, et les fiches produit (/produits/…).
// `/boutique` seul en fait partie : revenir à l'accueil de la boutique remet la mémoire à zéro, sans rien d'autre à faire.
export function isRememberable(pathname: string): boolean {
  return pathname === BOUTIQUE_HOME || pathname.startsWith("/boutique/") || pathname.startsWith("/produits/");
}

// Ce qu'on lit dans le stockage n'est jamais confiance aveugle (n'importe quel script de l'onglet peut l'écrire) : on ne
// suit qu'une adresse du site elle-même, jamais « //autre-site » ni « javascript: ».
export function safeResumeHref(stored: string | null): string | null {
  if (stored === null || stored.startsWith("//") || !/^\/[^\s\\]*$/.test(stored)) {
    return null;
  }
  const path = stored.split(/[?#]/)[0] ?? "";
  return isRememberable(path) ? stored : null;
}

function notifyChange() {
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function rememberShopPage(href: string) {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, href);
  } catch {
    return;
  }
  notifyChange();
}

export function forgetShopPage() {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    return;
  }
  notifyChange();
}

// D'où vient une fiche ouverte depuis une recherche (24/12) : sa flèche de retour ramène aux résultats, pas à une affiche de
// série que le client n'a jamais vue. Gardé avec la page ouverte : seule cette page-là y a droit.
const RESULTS_KEY = "dz-boutique-resultats";
const pathOf = (href: string) => href.split("?")[0];

export function rememberResults(opened: string, results: string) {
  try {
    window.sessionStorage.setItem(RESULTS_KEY, JSON.stringify([pathOf(opened), results]));
  } catch {
    // Stockage bloqué : la flèche mène à l'étape d'avant, comme sans recherche.
  }
}

export function resultsHref(pathname: string): string | null {
  try {
    const [opened, results] = JSON.parse(window.sessionStorage.getItem(RESULTS_KEY) ?? "[]") as string[];
    return opened === pathname ? safeResumeHref(results ?? null) : null;
  } catch {
    return null;
  }
}

export function forgetResults() {
  try {
    window.sessionStorage.removeItem(RESULTS_KEY);
  } catch {
    // Rien à oublier.
  }
}

// L'adresse où mène le lien « Boutique » : la dernière page mémorisée, sinon l'accueil de la boutique.
export function readBoutiqueHref(): string {
  try {
    return safeResumeHref(window.sessionStorage.getItem(STORAGE_KEY)) ?? BOUTIQUE_HOME;
  } catch {
    return BOUTIQUE_HOME;
  }
}

// Déjà dans la boutique (ou sur une fiche produit), le lien « Boutique » ne ramène pas à la mémoire, qui est la page
// affichée : il repart du début (03/12, demande de Mehdi).
export function boutiqueLinkHref(pathname: string, remembered: string): string {
  return isRememberable(pathname) ? BOUTIQUE_HOME : remembered;
}

export function subscribeBoutiqueMemory(onChange: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}
