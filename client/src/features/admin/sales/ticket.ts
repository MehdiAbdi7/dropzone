import { formatPrice } from "@/lib/format";
import type { Condition, Options, PaymentMethod } from "@/types/api";

// Le ticket de la vente au magasin (16/11, lot 3). Fonctions pures : ce que la page affiche (lignes,
// total, réduction), ce qu'elle refuse tout de suite, et ce qui part vers l'API.

export const MAX_PER_LINE = 10;
export const MAX_UNIT_PRICE = 10_000_000;

// Une variante trouvée par la recherche du comptoir (GET /admin/variants).
export type VariantHit = {
  reference: string;
  // Le produit de la variante : le remplacement sous garantie compare « même modèle » par produit et stockage.
  productId: number;
  productName: string;
  options: Options;
  condition: Condition;
  price: number;
  stock: number;
  conditionReport: string | null;
  image: string | null;
  // La fiche complète (18/11), pour le bouton « Détail », et le prix d'achat, pour la limite de la négociation.
  grade: number | null;
  batteryHealth: number | null;
  replacedParts: string[];
  compatibleParts: string[];
  defects: string[];
  limitations: string[];
  withBox: boolean | null;
  details: string | null;
  warrantyMonths: number | null;
  origin: string | null;
  // L'IMEI ou le numéro de série d'une occasion (11/12) : absent d'une API pas encore déployée.
  serialNumber?: string | null;
  purchasePrice: number | null;
  gifts: { name: string; quantity: number }[];
};

// Une ligne du ticket. `listPrice` : le prix catalogue ; `unitPrice` : le prix accordé (modifiable,
// NaN tant que le champ est vide, pour ne pas l'envoyer comme 0).
export type TicketLine = {
  key: string;
  reference: string;
  name: string;
  options: Options;
  condition: Condition;
  listPrice: number;
  unitPrice: number;
  quantity: number;
  maxQuantity: number;
  // La variante telle que la recherche l'a trouvée : le bouton « Détail » du ticket l'affiche sans autre appel.
  hit: VariantHit;
};

// Le prix accordé est-il sous le prix d'achat ? Faux quand l'un des deux manque : un champ vide (NaN) ou un
// prix d'achat inconnu ne doit rien annoncer.
export function belowPurchasePrice(unitPrice: number, purchasePrice: number | null): boolean {
  return purchasePrice !== null && !Number.isNaN(unitPrice) && unitPrice < purchasePrice;
}

export function addToTicket(lines: TicketLine[], hit: VariantHit): TicketLine[] {
  const maxQuantity = Math.min(hit.stock, MAX_PER_LINE);
  const existing = lines.find((line) => line.reference === hit.reference);
  if (existing) {
    return lines.map((line) =>
      line.reference === hit.reference ? { ...line, quantity: Math.min(line.quantity + 1, line.maxQuantity) } : line,
    );
  }
  return [
    ...lines,
    {
      key: hit.reference,
      reference: hit.reference,
      name: hit.productName,
      options: hit.options,
      condition: hit.condition,
      listPrice: hit.price,
      unitPrice: hit.price,
      quantity: 1,
      maxQuantity,
      hit,
    },
  ];
}

// Combien de fois chaque appareil est dans le ticket (par référence), et si la limite (le stock, 10 au plus) est atteinte.
// La recherche de produit reste ouverte pendant qu'on ajoute : chaque carte l'affiche, pour qu'un clic (ou un
// deuxième clic) ne passe jamais inaperçu.
export type OnTicket = { quantity: number; atLimit: boolean };

export function ticketQuantities(lines: Pick<TicketLine, "reference" | "quantity" | "maxQuantity">[]): Record<string, OnTicket> {
  return Object.fromEntries(lines.map((line) => [line.reference, { quantity: line.quantity, atLimit: line.quantity >= line.maxQuantity }]));
}

// Le message qui suit un clic : le premier ajout le dit, les suivants donnent la quantité (le texte change donc à
// chaque clic), et la limite est dite au lieu d'être subie en silence. Sans quantité connue, le message simple.
export function addedMessage(name: string, onTicket: OnTicket | undefined): string {
  if (!onTicket || (onTicket.quantity === 1 && !onTicket.atLimit)) return `Ajouté au ticket : ${name}`;
  return `${name} : ${onTicket.quantity} au ticket${onTicket.atLimit ? " (stock atteint)" : ""}`;
}

// Le message du haut de la recherche, à jour après un ajout comme après un retrait. `quantities` absent : la page
// ne compte rien (écrans de réparation), le message simple. Un appareil qui n'est plus dans le ticket est dit retiré.
export function pickedMessage(name: string, reference: string, quantities: Record<string, OnTicket> | undefined): string {
  if (!quantities) return addedMessage(name, undefined);
  if (!quantities[reference]) return `${name} : retiré du ticket`;
  return addedMessage(name, quantities[reference]);
}

// Le « − » d'une carte : retire un exemplaire, et la ligne disparaît quand il n'en reste plus. Rend le MÊME
// tableau si l'appareil n'est pas dans le ticket.
export function removeFromTicket(lines: TicketLine[], reference: string): TicketLine[] {
  const existing = lines.find((line) => line.reference === reference);
  if (!existing) return lines;
  if (existing.quantity <= 1) return lines.filter((line) => line.reference !== reference);
  return lines.map((line) => (line.reference === reference ? { ...line, quantity: line.quantity - 1 } : line));
}

export const ticketTotal = (lines: TicketLine[]): number =>
  lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);

// (prix catalogue − prix accordé) × quantité ; une ligne dont le prix est encore vide n'y compte pas.
export const ticketReduction = (lines: TicketLine[]): number =>
  lines.reduce(
    (sum, line) => (Number.isNaN(line.unitPrice) ? sum : sum + (line.listPrice - line.unitPrice) * line.quantity),
    0,
  );

// « 245 000 DA → 240 000 DA, −5 000 DA » (ou « +5 000 DA » quand c'est plus cher) ; null sans réduction.
export function reductionText(line: { listPrice: number; unitPrice: number }): string | null {
  if (Number.isNaN(line.unitPrice) || line.listPrice === line.unitPrice) return null;
  const difference = line.listPrice - line.unitPrice;
  return `${formatPrice(line.listPrice)} → ${formatPrice(line.unitPrice)}, ${difference > 0 ? "−" : "+"}${formatPrice(Math.abs(difference))}`;
}

export type SaleForm = { fullName: string; phone: string };

// Un numéro algérien : 10 chiffres commençant par 0, comme le serveur (espaces, points, tirets permis).
const isPhone = (value: string) => /^0[2-7]\d{8}$/.test(value.replace(/[\s.-]/g, ""));

// Les variantes d'UN modèle parmi ce que la recherche par mots a trouvé (chercher « iPhone 15 Pro »
// renvoie aussi « iPhone 15 Pro Max »). Aucun nom identique (nom de modèle de la série différent du
// nom du produit) : on garde ce qui reste, mais jamais un modèle voisin dont le nom ne fait que PROLONGER celui
// choisi (« iPhone 17 » ne reçoit pas « iPhone 17 Pro », 20/12).
export function hitsOfModel(hits: VariantHit[], modelName: string): VariantHit[] {
  const wanted = modelName.trim().toLowerCase();
  const nameOf = (hit: VariantHit) => hit.productName.trim().toLowerCase();
  const exact = hits.filter((hit) => nameOf(hit) === wanted);
  return exact.length > 0 ? exact : hits.filter((hit) => !nameOf(hit).startsWith(`${wanted} `));
}

// Le nom : 3 caractères au minimum, comme le serveur (obligatoire depuis le 16/12).
export const isClientName = (value: string) => value.trim().length >= 3;

// La fiche client est-elle complète ? Sert au badge du bouton « Formulaire client » : le formulaire est
// dans une fenêtre, le vendeur voit d'un coup d'œil s'il a encore quelque chose à remplir.
export const clientReady = (form: SaleForm): boolean => isClientName(form.fullName) && isPhone(form.phone.trim());

// Ce que l'API refuserait de toute façon, dit tout de suite en français.
export function ticketProblem(lines: TicketLine[], form: SaleForm): string | null {
  if (lines.length === 0) return "Le ticket est vide : ajoutez un appareil.";
  if (!isClientName(form.fullName)) return "Le nom du client : 3 caractères au minimum.";
  if (!isPhone(form.phone.trim())) return "Le téléphone du client : 10 chiffres, par exemple 0555 12 34 56.";
  for (const line of lines) {
    if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > line.maxQuantity) {
      return `Quantité de « ${line.name} » : de 1 à ${line.maxQuantity} (le stock).`;
    }
    if (!Number.isInteger(line.unitPrice) || line.unitPrice < 0 || line.unitPrice > MAX_UNIT_PRICE) {
      return `Prix de « ${line.name} » : un nombre entier de dinars, de 0 à 10 000 000.`;
    }
  }
  return null;
}

// Les lignes d'un ticket envoyées à l'API (vente au magasin et commande par téléphone). Le prix n'est envoyé que
// s'il a été négocié : sans lui, le serveur prend le prix catalogue d'AUJOURD'HUI. Envoyer toujours le prix vu à
// la recherche ferait passer un prix périmé pour une remise (ou un supplément) accordée par le vendeur.
export function ticketLinesBody(lines: TicketLine[]) {
  return lines.map((line) => ({
    reference: line.reference,
    quantity: line.quantity,
    ...(line.unitPrice !== line.listPrice ? { unitPrice: line.unitPrice } : {}),
  }));
}

// Le corps de POST /admin/sales.
export function buildSaleBody(input: {
  lines: TicketLine[];
  form: SaleForm;
  method: PaymentMethod;
  note: string;
  acceptLimitations: boolean;
}) {
  const note = input.note.trim();
  return {
    fullName: input.form.fullName.trim(),
    phone: input.form.phone.trim(),
    method: input.method,
    ...(note ? { note } : {}),
    acceptLimitations: input.acceptLimitations,
    lines: ticketLinesBody(input.lines),
  };
}

// Le prix catalogue a pu changer depuis la recherche (un autre admin, un autre onglet). Le
// récapitulatif du serveur (`current`) donne le prix d'aujourd'hui de chaque ligne : on y aligne
// le prix catalogue du ticket, et le prix accordé quand le vendeur ne l'avait pas négocié. Rend le
// MÊME tableau quand rien ne change, et les noms des lignes touchées pour le dire au vendeur.
export function syncCatalogPrices(
  lines: TicketLine[],
  current: { reference: string; unitPrice: number }[],
): { lines: TicketLine[]; changed: string[] } {
  const changed: string[] = [];
  const next = lines.map((line) => {
    const now = current.find((candidate) => candidate.reference === line.reference);
    if (!now || now.unitPrice === line.listPrice) return line;
    changed.push(line.name);
    return {
      ...line,
      listPrice: now.unitPrice,
      unitPrice: line.unitPrice === line.listPrice ? now.unitPrice : line.unitPrice,
    };
  });
  return { lines: changed.length > 0 ? next : lines, changed };
}

// Les prix négociés à envoyer avec la validation d'un retrait ou la confirmation d'une livraison :
// seulement ceux qui ont changé (rien d'envoyé, rien de négocié).
export function pricesToSend(
  lines: { id: number; unitPrice: number; originalPrice: number }[],
): { id: number; unitPrice: number }[] {
  return lines
    .filter((line) => !Number.isNaN(line.unitPrice) && line.unitPrice !== line.originalPrice)
    .map((line) => ({ id: line.id, unitPrice: line.unitPrice }));
}
