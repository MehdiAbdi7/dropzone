import type { NextConfig } from "next";

// Les en-têtes de sécurité de toutes les pages (l'API a les siens avec helmet). La CSP se
// limite à ce qui ne gêne pas les scripts en ligne de Next : interdire d'afficher le site
// dans un cadre (clickjacking), les <base> et <object>, et les formulaires vers un autre site.
// HSTS est déjà envoyé par Vercel.
const SECURITY_HEADERS = [
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
  },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
];

const nextConfig: NextConfig = {
  // Un dossier autonome pour l'image Docker (client/Dockerfile). Sans effet sur Vercel.
  output: "standalone",
  // La version du site, pour ne redemander les écrans hors ligne qu'après une mise à jour (lib/offline/downloadAll.ts).
  env: { NEXT_PUBLIC_BUILD_ID: process.env.VERCEL_GIT_COMMIT_SHA ?? String(Date.now()) },
  experimental: {
    // Une page déjà visitée est gardée 30 s dans le navigateur (02/12) : y revenir est immédiat. Un prix ou un stock peut
    // donc avoir 30 s de retard sur un retour ; un rechargement montre la valeur fraîche, et le panier comme la commande
    // revérifient prix et stock dans l'API.
    staleTimes: { dynamic: 30 },
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${process.env.API_URL}/:path*`,
      },
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  // Les anciennes pages d'un état (« Affaire » et « Reconditionné » se disent « Occasion » depuis le 23/11) : un lien partagé, dans une
  // story par exemple, ouvre la fiche dans cet état. Sa couleur et sa variante suivent, Next garde le reste de l'adresse.
  async redirects() {
    return [
      { source: "/produits/:slug/neuf", destination: "/produits/:slug/couleurs?etat=neuf", permanent: true },
      { source: "/produits/:slug/:step(occasion|affaire|reconditionne)", destination: "/produits/:slug/couleurs?etat=occasion", permanent: true },
    ];
  },
  // Les photos sont servies telles quelles par Cloudinary (28/12) : elles sont préparées avant l'envoi (webp, sans fond), et le
  // quota de redimensionnement de Vercel, une fois épuisé, répondait 402 à toute nouvelle largeur : la photo ne s'affichait pas.
  images: {
    unoptimized: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
