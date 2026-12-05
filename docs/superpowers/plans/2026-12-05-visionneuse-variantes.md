# Visionneuse des variantes : plan

**Spec :** `docs/superpowers/specs/2026-12-05-visionneuse-variantes-design.md`. Front seul, exécution dans la session.

1. `features/shop/variantViewerRules.ts` (+ test) : `usesVariantViewer(kind)`, `hasViewer(product)`, `deckOf(variants, condition)`,
   `startDeck(product, params)`, `variantTitle(condition, index, count)`, `variantLine(variant)`, `mainPhoto(product, variant)`,
   `variantSearch(current, condition, sku)`.
2. `features/shop/journey.ts` (+ test) : `byVariant`, étape « État et offres », `journeyTitle(current, steps)`,
   `seriesJourney(poster, kind)`.
3. `features/shop/useSwipe.ts` (repris de ColorViewer), `VariantViewer.tsx`, `VariantExplorer.tsx`, styles dans `color-viewer.css`.
4. Pages `couleurs`, `[slug]`, `neuf`, `occasion`, page de série ; `ColorsFromAddress` choisit la visionneuse.
5. Tests, `tsc`, ESLint, build, écran en 375 et 1280 sur la base de test locale.
