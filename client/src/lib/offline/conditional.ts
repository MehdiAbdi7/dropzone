// « Télécharger seulement ce qui a changé » (10/12) : on envoie au serveur la version qu'on garde (son ETag, qu'Express
// calcule d'après le contenu). Si rien n'a changé il répond 304, sans le contenu, et on reprend notre copie.
// `Cache-Control` est donné exprès (30/12) : sans lui, le navigateur ajoute « no-cache » à toute demande qui porte une version,
// et Express renvoie alors la réponse entière, jamais 304.
type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

export async function askIfChanged(url: string, kept: Response | undefined, fetcher: Fetcher = fetch): Promise<{ response: Response; unchanged: boolean }> {
  const version = kept?.headers.get("ETag");
  const response = await fetcher(url, { credentials: "include", headers: version ? { "If-None-Match": version, "Cache-Control": "max-age=0" } : {} });
  return kept && response.status === 304 ? { response: kept, unchanged: true } : { response, unchanged: false };
}
