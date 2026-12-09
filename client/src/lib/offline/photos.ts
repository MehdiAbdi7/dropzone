// Les photos du sélecteur de produits gardées pour le hors ligne (09/12), à côté du catalogue (catalog.ts). La bande
// passante Cloudinary coûte des crédits : on garde une version réduite, et une photo déjà gardée n'est jamais redemandée.
// La clé est l'adresse de la photo telle que l'écran la connaît (celle de la base) : elle change quand la photo change, et
// l'affichage retrouve la copie sans savoir quelle version réduite a été téléchargée.
export const PHOTO_CACHE = "dropzone-photos-v1";

const CLOUDINARY = "https://res.cloudinary.com/";
const UPLOAD = "/image/upload/";
// 600 px : de quoi remplir une carte du sélecteur sur un téléphone à écran dense. webp garde la transparence.
const SMALL = "c_limit,w_600,h_600,q_auto,f_webp/";

// L'adresse à télécharger, ou null pour ce qu'on ne garde pas (icônes et logos du site, autres hébergeurs).
export function smallPhoto(url: string): string | null {
  if (!url.startsWith(CLOUDINARY) || !url.includes(UPLOAD)) return null;
  return url.replace(UPLOAD, `${UPLOAD}${SMALL}`);
}

// Ce qu'on utilise de Cache Storage : le vrai `Cache` du navigateur, ou une table dans les tests.
export type PhotoStore = Pick<Cache, "match" | "put" | "keys">;
type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

// `stillValid` : faux si le catalogue a été oublié (déconnexion, autre compte) pendant le téléchargement.
export async function keepPhoto(
  store: PhotoStore,
  url: string,
  stillValid: () => boolean,
  fetcher: Fetcher = fetch,
): Promise<"kept" | "already" | "ignored"> {
  const small = smallPhoto(url);
  if (!small) return "ignored";
  if (await store.match(url)) return "already";
  // « cors » et sans cookies : Cloudinary l'autorise. Une réponse opaque (« no-cors ») compterait pour des Mo dans le quota.
  const response = await fetcher(small, { mode: "cors", credentials: "omit" });
  if (!response.ok) throw new Error(`${small} : ${response.status}`);
  if (!stillValid()) return "ignored";
  await store.put(url, response);
  return "kept";
}

export type PhotoUsage = { count: number; bytes: number };

export async function photoUsage(store: PhotoStore): Promise<PhotoUsage> {
  const sizes = await Promise.all(
    (await store.keys()).map(async (request) => {
      const response = await store.match(request.url);
      return response ? (await response.blob()).size : 0;
    }),
  );
  return { count: sizes.length, bytes: sizes.reduce((total, size) => total + size, 0) };
}

export function photoSummary({ count, bytes }: PhotoUsage): string {
  if (count === 0) return "Aucune photo gardée.";
  const megabytes = bytes / 1_000_000;
  const size = megabytes < 0.1 ? "moins de 0,1" : megabytes.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  return `${count} ${count > 1 ? "photos gardées" : "photo gardée"}, ${size} Mo.`;
}

// La copie d'une photo, pour l'afficher quand elle ne charge pas. `caches.match` ne crée pas de cache vide chez un visiteur.
export async function keptPhoto(url: string): Promise<Blob | null> {
  if (!("caches" in window)) return null;
  const response = await caches.match(url, { cacheName: PHOTO_CACHE });
  return response ? response.blob() : null;
}
