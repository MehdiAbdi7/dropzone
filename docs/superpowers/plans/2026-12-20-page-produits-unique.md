# Page Produits unique : plan

**Spec :** docs/superpowers/specs/2026-12-20-page-produits-unique-design.md

1. API : filtre `series` sur `GET /admin/products` (test dans `admin.productFilters.test.ts`).
2. `features/admin/rayons/` : `selection.ts` (rayon ouvert dans l'adresse, règle « supprimable », testé),
   `RayonTree`, `RayonHeader` (+ / Modifier / Supprimer), `SeriesEditor` (repris de la page série).
3. `/admin/produits` : arbre + liste, Modifier et Supprimer par ligne.
4. Les pages `/admin/catalogue/...` renvoient vers `/admin/produits` avec le rayon ouvert ; onglet « Rangement » retiré.
5. Personnalisation : onglets « Site web » (+ couvertures de séries, logos) et « Back-office » (listes).
6. Vérification : tests, types, lint, écran PC et téléphone.
