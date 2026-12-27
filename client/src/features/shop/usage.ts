// L'usage d'un PC portable (27/12) : une ou plusieurs valeurs de la liste « Usage » (Listes), écrites sur sa fiche et séparées
// par « · ». La Boutique fait un bouton par usage porté par au moins un PC.
export const USAGE_SEPARATOR = " · ";
// Ceux de départ, dans cet ordre (le même que la migration) ; ceux ajoutés ensuite suivent, de A à Z.
const FIRST = ["Web et famille", "Études et bureautique", "Gaming", "Montage vidéo et photo", "Graphisme et design", "Développement", "3D et architecture", "Léger et autonome", "Tactile et 2-en-1"];

// Dans chaque usage, où se situe le PC. La gamme s'écrit après l'usage : « Gaming : haut de gamme ».
export const USAGE_TIERS = [
  { slug: "entree", label: "Entrée de gamme", short: "Entrée" },
  { slug: "milieu", label: "Milieu de gamme", short: "Milieu" },
  { slug: "haut", label: "Haut de gamme", short: "Haut" },
];
const TIER_MARK = " : ";

export type UsageGroup = { slug: string; label: string; short: string };
export type PickedUsage = { label: string; tier: string | null };

// « Gaming : haut de gamme · Développement » → chaque usage et sa gamme (`tier` : « haut » ; null quand elle n'est pas réglée).
export const pickedUsages = (value: string | null | undefined): PickedUsage[] =>
  (value?.split(USAGE_SEPARATOR) ?? []).flatMap((part) => {
    const [label, tier] = part.split(TIER_MARK).map((one) => one.trim());
    return label ? [{ label, tier: USAGE_TIERS.find((one) => one.label.toLowerCase() === tier?.toLowerCase())?.slug ?? null }] : [];
  });

export const usagesValue = (picked: PickedUsage[]): string =>
  picked.map(({ label, tier }) => [label, USAGE_TIERS.find((one) => one.slug === tier)?.label.toLowerCase()].filter(Boolean).join(TIER_MARK)).join(USAGE_SEPARATOR);

// La gamme suit la configuration (27/12, remarque de Mehdi : un même modèle a du milieu et du haut de gamme) : les usages viennent
// du PC, la gamme de chacun vient de la variante.
export const variantUsage = (model: string | null | undefined, tiers: string | null | undefined): string => {
  const own = pickedUsages(tiers);
  return usagesValue(pickedUsages(model).map(({ label }) => ({ label, tier: own.find((one) => one.label === label)?.tier ?? null })));
};

export const usagesOf = (value: string | null | undefined): string[] => pickedUsages(value).map((usage) => usage.label);

// Ce qui s'écrit dans l'adresse : « Création et calcul » → « creation-et-calcul ».
export const usageSlug = (label: string): string =>
  label.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Le nom quand la place est comptée : son premier mot.
export const usageShort = (label: string): string => label.split(" ")[0];

export function usageGroups(values: (string | null | undefined)[]): UsageGroup[] {
  const rank = (label: string) => (FIRST.includes(label) ? FIRST.indexOf(label) : FIRST.length);
  return [...new Set(values.flatMap(usagesOf))]
    .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, "fr"))
    .map((label) => ({ slug: usageSlug(label), label, short: usageShort(label) }));
}

// Le choix lu dans l'adresse : un usage (« gaming »), ou un usage dans une gamme (« gaming.haut »). Un usage qu'aucun PC ne
// porte est écarté par la recherche (settle).
export const usageFrom = (slug: string | null): string | null => slug || null;

export const matchesUsage = (value: string | null | undefined, wanted: string | null): boolean => {
  if (!wanted) return true;
  const [slug, tier] = wanted.split(".");
  return pickedUsages(value).some((usage) => usageSlug(usage.label) === slug && (!tier || usage.tier === tier));
};

// « Gaming, haut de gamme » : le filtre en cours écrit en clair.
export const usageText = (wanted: string, groups: UsageGroup[]): string => {
  const [slug, tier] = wanted.split(".");
  const label = groups.find((group) => group.slug === slug)?.label ?? slug;
  return [label, USAGE_TIERS.find((one) => one.slug === tier)?.label.toLowerCase()].filter(Boolean).join(", ");
};

// Le texte d'un usage, « Titre : texte » sur chaque ligne ; une ligne sans titre reste une phrase.
export const usageLines = (description: string | null | undefined): { title: string | null; text: string }[] =>
  (description ?? "").split("\n").map((line) => line.trim()).filter(Boolean).map((line) => {
    const [, title, text] = /^([^:]{2,24}) : (.+)$/.exec(line) ?? [];
    return title ? { title, text } : { title: null, text: line };
  });

// Le texte de départ d'une variante : ce que dit chaque gamme du PC, « Gaming : … », une ligne par usage.
export const runsFromTiers = (value: string | null | undefined, list: { label: string; description?: string | null }[]): string =>
  pickedUsages(value)
    .flatMap(({ label, tier }) => {
      const title = USAGE_TIERS.find((one) => one.slug === tier)?.label;
      const line = usageLines(list.find((one) => one.label === label)?.description).find((one) => one.title === title);
      return title && line ? [`${label} : ${line.text}`] : [];
    })
    .join("\n");
