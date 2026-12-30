import { formatPrice } from "@/lib/format";
import type { AdminProduct, AdminVariant, GiftOption } from "@/features/admin/api/productsApi";
import type { VariantHit } from "./ticket";

// Ce que le bouton « Détail » de la vente montre (18/11) : une ligne par information de la fiche de l'appareil,
// pour que le vendeur réponde au client qui demande « il a quoi, cet appareil ? ». Fonction pure : la fenêtre
// ne fait que les afficher.
// `secret` (27/11) : une ligne qui révèle un prix d'achat. La fenêtre la cache derrière le code des prix d'achat.
export type DetailRow = { label: string; value: string; secret?: boolean };

const list = (items: string[], empty: string) => (items.length > 0 ? items.join(", ") : empty);

const BOX = { true: "Avec sa boîte d'origine", false: "Sans sa boîte d'origine", null: "Boîte non précisée" };

// Les choix de la variante qui ont leur propre ligne (11/12) : le stockage et la couleur d'abord, puis le reste
// (SIM, RAM...) dans l'ordre où le gérant les a saisis. Avant, tout tenait sur une seule ligne grise sous la photo.
const FIRST_OPTIONS = ["Stockage", "Couleur"];

export function variantDetailRows(source: VariantHit): DetailRow[] {
  // Le client peut passer en ligne avant l'API : une réponse sans les nouveaux champs se lit comme « rien ».
  const hit = {
    ...source,
    replacedParts: source.replacedParts ?? [],
    compatibleParts: source.compatibleParts ?? [],
    defects: source.defects ?? [],
    limitations: source.limitations ?? [],
    gifts: source.gifts ?? [],
    purchasePrice: source.purchasePrice ?? null,
    serialNumber: source.serialNumber ?? null,
  };
  const rows: DetailRow[] = [];
  const add = (label: string, value: string) => rows.push({ label, value });

  // Les choix de la variante (Stockage, Couleur, SIM...) : une ligne chacun, ceux de FIRST_OPTIONS en tête.
  const names = Object.keys(hit.options);
  const ordered = [...FIRST_OPTIONS.filter((name) => names.includes(name)), ...names.filter((name) => !FIRST_OPTIONS.includes(name))];
  for (const name of ordered) add(name, hit.options[name]);

  if (hit.condition === "new") {
    add("État", "Neuf scellé");
  } else {
    add("Note", hit.grade === null ? "non précisée" : `${hit.grade}/10`);
    add("Batterie", hit.batteryHealth === null ? "non mesurée" : `${hit.batteryHealth} %`);
    // Une pièce changée est « compatible » (pas d'origine) ou « d'origine » (celle du fabricant).
    const replaced = hit.replacedParts.map((part) => `${part} (${hit.compatibleParts.includes(part) ? "compatible" : "d'origine"})`);
    add("Pièces changées", list(replaced, "aucune"));
    add("Défauts", list(hit.defects, "aucun"));
    add("Limitations", list(hit.limitations, "aucune"));
    add("Boîte", BOX[`${hit.withBox}`]);
  }

  add("Garantie", hit.warrantyMonths === null ? "aucune" : `${hit.warrantyMonths} mois`);
  if (hit.origin) add("Origine", hit.origin);
  if (hit.details) add("Détails", hit.details);
  if (hit.gifts.length > 0) add("Cadeaux offerts", hit.gifts.map((gift) => `${gift.quantity} × ${gift.name}`).join(", "));

  // Les numéros qui désignent CET appareil : la référence (le code-barres de l'étiquette) et,
  // pour une occasion, son IMEI ou son numéro de série (« non renseigné » tant que le gérant ne l'a pas saisi).
  add("Référence", hit.reference);
  if (hit.condition === "refurbished") add("IMEI / N° de série", hit.serialNumber ?? "non renseigné");

  add("Stock", `${hit.stock} en stock`);
  add("Prix de vente", formatPrice(hit.price));
  if (hit.purchasePrice === null) {
    add("Prix d'achat", "non renseigné");
  } else {
    rows.push({ label: "Prix d'achat", value: formatPrice(hit.purchasePrice), secret: true });
  }
  return rows;
}

// Une variante de « Produits et stock » lue comme une trouvaille de la recherche : la même fenêtre « Détail » sert aux deux
// (30/12). `colors` : les photos du modèle par couleur ; `gifts` : les articles qu'on peut offrir, pour leur nom. Un lot montre
// la référence de chacun de ses appareils.
export function hitOfVariant(product: AdminProduct, variant: AdminVariant, colors: { name: string; photoUrl: string | null }[], gifts: GiftOption[]): VariantHit {
  const color = variant.options.Couleur?.toLowerCase();
  return {
    ...variant,
    reference: variant.units?.map((unit) => unit.reference).join(", ") || variant.reference,
    productId: product.id,
    productName: product.name,
    conditionReport: null,
    image: colors.find((item) => item.name.toLowerCase() === color)?.photoUrl ?? product.images[0]?.url ?? null,
    gifts: variant.gifts.map((gift) => ({ name: gifts.find((option) => option.id === gift.giftVariantId)?.label ?? `Article n° ${gift.giftVariantId}`, quantity: gift.quantity })),
  };
}
