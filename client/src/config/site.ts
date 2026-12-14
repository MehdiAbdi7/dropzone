// L'adresse publique du site et son indexation, lues par le layout (metadata), robots.ts et
// sitemap.ts, à la CONSTRUCTION du site. Mettre le site en ligne pour de vrai : SITE_URL vers le vrai domaine et
// SITE_INDEXABLE=true (variables Vercel, ou variables GitHub pour le VPS), puis reconstruire, sans toucher au code (le bandeau de démo est retiré depuis le 23/11).
export const SITE_URL = (process.env.SITE_URL || "https://dropzone-eight.vercel.app").replace(/\/$/, "");

// En démo, le site n'est pas indexé : `noindex` dans les pages et tout refusé dans robots.txt.
export const SITE_INDEXABLE = process.env.SITE_INDEXABLE === "true";
