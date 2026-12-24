// Le tri des PC portables par usage (14/12) : les valeurs « Usage » des fiches, regroupées en quatre choix. `slug` est
// ce qui s'écrit dans l'adresse (`?usage=gaming`).
export const USAGE_GROUPS = [
  { slug: "gaming", label: "Gaming", values: ["Gaming"] },
  { slug: "bureautique", label: "Bureautique", values: ["Bureautique professionnelle", "Bureautique et usage familial"] },
  { slug: "creation", label: "Création et calcul", values: ["Création et multimédia", "Création et usage professionnel", "Station de travail"] },
  { slug: "leger", label: "Léger et 2-en-1", values: ["Ultraportable", "2-en-1 tactile"] },
];

// Le choix lu dans l'adresse ; `null` (tous les usages) pour une valeur absente ou inconnue.
export const usageFrom = (slug: string | null): string | null => (USAGE_GROUPS.some((group) => group.slug === slug) ? slug : null);

export function matchesUsage(value: string | null | undefined, slug: string | null): boolean {
  if (!slug) return true;
  return USAGE_GROUPS.some((group) => group.slug === slug && group.values.includes(value ?? ""));
}
