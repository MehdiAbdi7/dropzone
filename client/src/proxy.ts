import { NextResponse, type NextRequest } from "next/server";
import { catalogRedirect, productQueryRedirect } from "@/lib/legacyRedirect";

export function proxy(request: NextRequest) {
  // La page /produits n'existe plus (01/12) : une ancienne adresse part vers la Boutique par une vraie
  // redirection. Les fiches /produits/<slug> ne sont pas concernées (le matcher ne prend que /produits).
  if (request.nextUrl.pathname === "/produits") {
    return NextResponse.redirect(new URL(catalogRedirect(request.nextUrl.searchParams), request.url));
  }

  // Les fiches produit n'arrivent ici qu'avec des paramètres de couleur (matcher).
  if (request.nextUrl.pathname.startsWith("/produits/")) {
    const target = productQueryRedirect(request.nextUrl.pathname, request.nextUrl.searchParams);
    return target ? NextResponse.redirect(new URL(target, request.url)) : NextResponse.next();
  }

  // Première des trois couches de protection : sans cookie de connexion, /compte et
  // /admin renvoient tout de suite vers /connexion. Le proxy ne vérifie pas le jeton
  // (il ne connaît pas le secret) : le layout le fait côté serveur, puis l'API à
  // chaque requête. C'est l'API qui protège vraiment les données.
  if (!request.cookies.has("token")) {
    const login = new URL("/connexion", request.url);
    login.searchParams.set("suite", request.nextUrl.pathname);
    return NextResponse.redirect(login);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/produits",
    "/compte/:path*",
    "/admin/:path*",
    { source: "/produits/:slug", has: [{ type: "query", key: "couleur" }] },
    { source: "/produits/:slug/:step(neuf|occasion)", has: [{ type: "query", key: "couleur" }] },
    { source: "/produits/:slug/:step(neuf|occasion)", has: [{ type: "query", key: "apercu" }] },
    { source: "/produits/:slug/:step(neuf|occasion)", has: [{ type: "query", key: "variante" }] },
    // La page des couleurs sans état ni variante : le client choisit d'abord Neuf ou Occasion (18/12).
    {
      source: "/produits/:slug/couleurs",
      missing: [
        { type: "query", key: "etat" },
        { type: "query", key: "variante" },
      ],
    },
  ],
};
