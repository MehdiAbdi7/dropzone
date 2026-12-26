import type { MetadataRoute } from "next";
import { SITE_INDEXABLE, SITE_URL } from "@/config/site";

// robots.txt. En démo : rien à indexer. En ligne : tout sauf les pages privées.
export default function robots(): MetadataRoute.Robots {
  if (!SITE_INDEXABLE) {
    return {
      rules: [
        // Les robots qui fabriquent l'aperçu d'un lien partagé ne sont pas des moteurs de recherche : sans eux, pas
        // d'image sous le lien. Les pages gardent leur `noindex`.
        { userAgent: ["facebookexternalhit", "Facebot", "Twitterbot", "LinkedInBot", "WhatsApp", "TelegramBot", "Discordbot"], allow: "/" },
        { userAgent: "*", disallow: "/" },
      ],
    };
  }
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/compte", "/connexion", "/inscription", "/panier", "/commande"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
