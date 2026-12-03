// Ce lien mène-t-il à la page déjà affichée ? Même site, même chemin et mêmes choix dans l'adresse. Un lien vers une
// section (« /#categories ») n'en est pas un : il défile vers elle (HashLink).
export function isCurrentPage(link: string, current: string): boolean {
  const to = new URL(link);
  const from = new URL(current);
  return to.hash === "" && to.origin === from.origin && to.pathname === from.pathname && to.search === from.search;
}
