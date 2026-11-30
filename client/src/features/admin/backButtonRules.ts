// Les règles du bouton retour du back-office (30/11, demande de Mehdi : « primordial sur toutes les pages »).
// Deux questions, deux fonctions, sans React : on peut les tester seules (backButtonRules.test.ts).

// Le bouton est partout SAUF sur la première page du rôle (`home` : celle où on arrive après la connexion, voir homeFor) :
// de là, il n'y a plus nulle part où revenir. Une adresse peut finir par « / » ou porter des paramètres : on compare
// le chemin seul.
export function showsBackButton(pathname: string, home: string): boolean {
  const clean = (path: string) => (path.length > 1 ? path.replace(/\/+$/, "") : path);
  return clean(pathname) !== clean(home);
}

// Où va le clic. `cameFromAdmin` : la personne a déjà changé de page DANS le back-office pendant cette visite. Alors
// « page précédente » est sûre : c'est une page du back-office. Sinon (elle a ouvert la page directement, par un favori ou
// un lien), le navigateur la renverrait peut-être sur un autre site : on la ramène à sa première page.
export function backAction(cameFromAdmin: boolean): "history" | "home" {
  return cameFromAdmin ? "history" : "home";
}
