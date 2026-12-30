// Les photos du sélecteur de produits gardées pour le hors ligne (09/12), à côté du catalogue (catalog.ts). La bande
// passante Cloudinary coûte des crédits : on garde une version réduite, et une photo déjà gardée n'est jamais redemandée.
// La clé est l'adresse de la photo telle que l'écran la connaît (celle de la base) : elle change quand la photo change, et
// l'affichage retrouve la copie sans savoir quelle version réduite a été téléchargée.
// Le nom est répété dans public/sw.js, qui sert ces copies sans réseau.
export const PHOTO_CACHE = "dropzone-photos-v2";

const CLOUDINARY = "https://res.cloudinary.com/";
const UPLOAD = "/image/upload/";
// `e_trim` (30/12, d'où la v2) : sans le vide autour, comme à l'écran (stagePhoto). 600 px : de quoi remplir une carte du sélecteur sur un téléphone à écran dense. webp garde la transparence.
const SMALL = "e_trim/c_limit,w_600,h_600,q_auto,f_webp/";

// L'adresse à télécharger, ou null pour ce qu'on ne garde pas (icônes et logos du site, autres hébergeurs).
export function smallPhoto(url: string): string | null {
  if (!url.startsWith(CLOUDINARY) || !url.includes(UPLOAD)) return null;
  return url.replace(UPLOAD, `${UPLOAD}${SMALL}`);
}

// Ce qu'on utilise de Cache Storage : le vrai `Cache` du navigateur, ou une table dans les tests.
export type PhotoStore = Pick<Cache, "match" | "put" | "keys">;
// Le refus d'une photo, avec sa raison : 404, elle n'existe plus chez Cloudinary.
export class PhotoRefused extends Error {
  constructor(
    url: string,
    readonly status: number,
  ) {
    super(`${url} : ${status}`);
  }
}
type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

// Garde une photo et rend son poids (0 : rien à télécharger). `stillValid` : faux si le catalogue a été oublié (déconnexion, autre compte) pendant le téléchargement.
export async function keepPhoto(
  store: PhotoStore,
  url: string,
  stillValid: () => boolean,
  fetcher: Fetcher = fetch,
): Promise<number> {
  const small = smallPhoto(url);
  if (!small || (await store.match(url))) return 0;
  // « cors » et sans cookies : Cloudinary l'autorise. Une réponse opaque (« no-cors ») compterait pour des Mo dans le quota.
  const response = await fetcher(small, { mode: "cors", credentials: "omit" });
  if (!response.ok) throw new PhotoRefused(small, response.status);
  if (!stillValid()) return 0;
  await store.put(url, response.clone());
  return (await response.blob()).size;
}

export type PhotoUsage = { count: number; bytes: number };

export async function photoUsage(store: PhotoStore): Promise<PhotoUsage> {
  const sizes = await Promise.all(
    (await store.keys()).map(async (request) => {
      const response = await store.match(request.url);
      if (!response) return 0;
      // Le poids annoncé par Cloudinary évite de relire chaque photo. Une page compressée, elle, annonce son poids compressé.
      const announced = response.headers.get("Content-Encoding") ? 0 : Number(response.headers.get("Content-Length"));
      return announced || (await response.blob()).size;
    }),
  );
  return { count: sizes.length, bytes: sizes.reduce((total, size) => total + size, 0) };
}

// La copie d'une photo, pour l'afficher quand elle ne charge pas. `caches.match` ne crée pas de cache vide chez un visiteur.
export async function keptPhoto(url: string): Promise<Blob | null> {
  if (!("caches" in window)) return null;
  const response = await caches.match(url, { cacheName: PHOTO_CACHE });
  return response ? response.blob() : null;
}
