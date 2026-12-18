// Les anciennes adresses Affaires vont maintenant au parcours de sélection de la Boutique.
export function legacyCatalogRedirect(params: URLSearchParams): string | null {
  if (params.get("condition") !== "reconditionne" && params.get("offre") !== "affaire") {
    return null;
  }
  return "/boutique";
}

// La page /produits n'existe plus (01/12) : la liste des affaires, la recherche et les accessoires d'un modèle passent par
// les pages de la Boutique (la recherche de séries de l'en-tête mène à la page de la série). Toute ancienne adresse
// /produits?... part donc vers la Boutique, vers sa catégorie ou sa marque quand l'adresse les donne.
export function catalogRedirect(params: URLSearchParams): string {
  const legacy = legacyCatalogRedirect(params);
  if (legacy) {
    return legacy;
  }
  if (params.get("condition") === "affaire") {
    return "/boutique";
  }
  const category = params.get("category");
  if (!category) {
    return "/boutique";
  }
  const brand = params.get("brand");
  return `/boutique/${encodeURIComponent(category)}${brand ? `/${encodeURIComponent(brand)}` : ""}`;
}

// Refonte du 12/11 : les accessoires n'ont plus d'étape marque ni d'affiches, mais une page à
// filtres. Les anciennes adresses (`/boutique/accessoires/chargeurs`, ou `/coques/iphone` pour
// les affiches d'une marque) mènent au même choix sur la nouvelle page.
export function accessoryRedirect(category: string, type: string, maker?: string): string {
  const params = new URLSearchParams({ type });
  if (maker) params.set("marque", maker);
  return `/boutique/${category}?${params.toString()}`;
}

// Les 30 anciens verres (un par série) et 37 anciennes coques ont été remplacés (12/11) : une
// ancienne fiche partagée mène à la nouvelle page de son type plutôt qu'à une page introuvable.
// `apiAnswers` : si l'API ne répond pas, la fiche existe peut-être encore (une coque actuelle
// commence aussi par « coque- ») : pas de redirection, la page dit que la boutique ne répond pas.
export function retiredProductRedirect(slug: string, apiAnswers: boolean): string | null {
  if (!apiAnswers) return null;
  if (slug.startsWith("verre-trempe-")) return "/boutique/accessoires?type=incassable-ecran";
  if (slug.startsWith("coque-")) return "/boutique/accessoires?type=coques";
  return null;
}

// Les pages produit sont gardées en cache (05/12) : elles ne lisent plus l'adresse côté serveur. Un lien avec des
// paramètres de couleur (ancienne fiche, story Instagram vers le neuf ou l'occasion) part vers la page des couleurs.
// Depuis le 18/12, Neuf ou Occasion se choisit d'abord : une ancienne fiche `?couleur=` et la page des couleurs sans état
// ni variante repartent vers la page du modèle. null : rien à faire. Un modèle sans couleurs qui arrive à la page des
// couleurs est renvoyé à sa fiche par cette page.
export function productQueryRedirect(pathname: string, params: URLSearchParams): string | null {
  const [, root, slug, step, ...rest] = pathname.split("/");
  if (root !== "produits" || !slug || rest.length > 0) return null;
  const query = new URLSearchParams();
  if (step === undefined) {
    return params.has("couleur") ? `/produits/${slug}` : null;
  }
  if (step === "couleurs") {
    return params.has("etat") || params.has("variante") ? null : `/produits/${slug}`;
  }
  if (step === "neuf" || step === "occasion") {
    for (const key of ["couleur", "apercu", "variante"]) {
      const value = params.get(key);
      if (value) query.set(key, value);
    }
    if (query.size > 0) {
      return `/produits/${slug}/couleurs?${new URLSearchParams([["etat", step], ...query])}`;
    }
  }
  return null;
}
