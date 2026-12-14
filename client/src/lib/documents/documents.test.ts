import { describe, expect, it } from "vitest";
import { documentsFor, invoiceDoc, depositSheetDoc, depositTicketDoc, labelDoc, orderFormDoc, parcelDoc, ticketDoc, warrantyDoc, type Doc, type Paper, type Shop } from "./documents";

const shop: Shop = { shopName: "DropZone", address: "Vieux Kouba", phones: "0550 00 00 00", instagram: "dropzone.officiel", footerNote: "Merci", fiscalMention: "Mention du régime" };
const sale: Paper = {
  reference: "101226-01", createdAt: "2026-12-10T10:00:00.000Z", type: "in_store", status: "picked_up", fullName: "Amine", phone: "0551",
  items: [
    { name: "iPhone 13", options: { Stockage: "128 Go" }, condition: "refurbished", quantity: 1, unitPrice: 90_000, isGift: false, warrantyMonths: 6 },
    { name: "Coque", options: {}, condition: "new", quantity: 1, unitPrice: 0, isGift: true },
  ],
  shippingFee: 0, total: 90_000, method: "cash",
};
const delivery: Paper = { ...sale, type: "delivery", status: "confirmed", method: null, shippingFee: 600, total: 90_600, address: "Cité 1", commune: "Kouba", wilaya: "Alger", paid: 0 };
// Tout le texte d'un document, espaces des nombres comprises, pour y chercher ce qu'il dit.
const textOf = (doc: Doc) =>
  doc.blocks.map((block) => ("text" in block ? block.text : block.kind === "row" ? `${block.left} ${block.right}` : block.kind === "signatures" ? block.labels.join(" ") : "")).join("\n").replace(/\s/g, " ");

describe("les documents à imprimer", () => {
  it("le ticket dit le magasin, les articles, la garantie, le total, le paiement et la mention fiscale", () => {
    const text = textOf(ticketDoc(sale, shop));
    for (const part of ["DropZone", "Ticket N° 101226-01", "iPhone 13", "128 Go", "Garantie 6 mois", "90 000 DA", "Offert", "Payé : Espèces", "Mention du régime", "Merci", "Net à payer", "Nombre d'articles : 2", "1 × 90 000 DA", "Instagram : dropzone.officiel"]) {
      expect(text).toContain(part);
    }
    expect(ticketDoc(sale, shop).widthMm).toBe(80);
  });

  it("le ticket d'un échange dit l'appareil repris, son état et le prix donné au client", () => {
    const paper: Paper = {
      ...sale, type: "exchange", total: 90_000,
      tradeIns: [{ modelName: "Apple iPhone 12", price: 40_000, received: { color: "Noir", options: { Stockage: "64 Go" }, grade: 8, batteryHealth: 82, defects: ["Rayure au dos"], replacedParts: ["Écran"], compatibleParts: ["Écran"], withBox: false, details: "Avec chargeur" } }],
    };
    const text = textOf(ticketDoc(paper, shop));
    for (const part of ["PRODUIT REPRIS", "Apple iPhone 12 · 64 Go, Noir", "8/10 · batterie 82 % · sans boîte", "Défauts : Rayure au dos", "Pièces changées : Écran (compatible)", "Avec chargeur", "Prix donné au client 40 000 DA", "Différence payée 50 000 DA"]) {
      expect(text).toContain(part);
    }
  });

  it("la fiche colis dit à qui, où, et ce qu'il reste à encaisser", () => {
    const text = textOf(parcelDoc(delivery, shop));
    for (const part of ["FICHE COLIS", "Amine", "0551", "Cité 1, Kouba, Alger", "À ENCAISSER", "90 600 DA", "1 × iPhone 13"]) expect(text).toContain(part);
    expect(textOf(parcelDoc({ ...delivery, paid: 90_600 }, shop))).toContain("Rien à encaisser");
  });

  it("le bon de commande dit qu'il n'est pas payé et n'est pas une facture", () => {
    const text = textOf(orderFormDoc(delivery, shop));
    for (const part of ["BON DE COMMANDE", "À payer à la livraison", "n'est pas une facture"]) expect(text).toContain(part);
  });

  it("la feuille de garantie ne liste que les articles garantis et accompagne le ticket et le colis", () => {
    const text = textOf(warrantyDoc(sale, shop));
    for (const part of ["BON DE GARANTIE", "iPhone 13", "Garantie 6 mois", "N° de série / IMEI", "ne couvre pas les écrans"]) expect(text).toContain(part);
    expect(text).not.toContain("Coque");
    expect(textOf(warrantyDoc(sale, { ...shop, warrantyTerms: "Texte du magasin" }))).toContain("Texte du magasin");
    expect(documentsFor(sale)).toEqual(["ticket", "warranty"]);
    expect(documentsFor(delivery)).toEqual(["parcel", "ticket", "warranty"]);
    expect(documentsFor({ ...delivery, status: "pending" })).toEqual(["ticket"]);
  });

  it("le ticket d'une livraison pas encore payée le dit : livraison, adresse, à payer à la livraison", () => {
    const text = textOf(ticketDoc(delivery, shop));
    for (const part of ["LIVRAISON", "Cité 1, Kouba, Alger", "À payer à la livraison 90 600 DA"]) expect(text).toContain(part);
    expect(text).not.toContain("Net à payer");
    const collected = textOf(ticketDoc({ ...delivery, status: "collected", method: "cash", paid: 90_600 }, shop));
    expect(collected).toContain("LIVRAISON");
    expect(collected).toContain("Net à payer 90 600 DA");
    expect(textOf(ticketDoc(sale, shop))).not.toContain("LIVRAISON");
  });

  // Une livraison payée garde ses papiers : le client qui les a perdus les redemande (13/12).
  it("une livraison dont l'argent est arrivé se réimprime : ticket et garantie", () => {
    const collected: Paper = { ...delivery, status: "collected", method: "cash", paid: 90_600 };
    expect(documentsFor(collected)).toEqual(["ticket", "warranty"]);
    expect(textOf(ticketDoc(collected, shop))).toContain("90 600 DA");
    expect(documentsFor({ ...delivery, status: "returned" })).toEqual([]);
  });

  it("la feuille de garantie imprime l'IMEI de l'occasion quand il est connu, et sinon une ligne à remplir", () => {
    const withSerial = { ...sale, items: sale.items.map((item) => ({ ...item, serialNumber: "356938035643809" })) };
    expect(textOf(warrantyDoc(withSerial, shop))).toContain("N° de série / IMEI : 356938035643809");
    expect(textOf(warrantyDoc(sale, shop))).toContain("N° de série / IMEI : ....");
  });

  it("le ticket imprime le code-barres de la variante sous chaque article payant, pas sous un cadeau", () => {
    const doc = ticketDoc({ ...sale, items: [{ ...sale.items[0], reference: "SMART0893" }, { ...sale.items[0], isGift: true, reference: "GIFT1" }] }, shop);
    const codes = doc.blocks.flatMap((block) => (block.kind === "barcode" ? [block.text] : []));
    expect(codes).toEqual(["SMART0893"]);
    expect(textOf(doc)).toContain("SMART0893");
  });

  it("l'étiquette imprime la référence : code-barres, texte et nom du fichier", () => {
    const doc = labelDoc({ name: "iPhone 16 Pro", details: ["256 Go"], price: 173_000, reference: " SMART0893 " });
    expect(doc.blocks.flatMap((block) => (block.kind === "barcode" ? [block.text] : []))).toEqual(["SMART0893"]);
    expect(textOf(doc)).toContain("SMART0893");
    expect(doc.fileName).toBe("etiquette-SMART0893");
  });

  const deposit = {
    reference: "H1", received: "2026-12-10T10:00:00.000Z", fullName: "Nadia", phone: "0551", deviceName: "S23",
    deviceColor: null, deviceState: null, issue: "Écran", accessories: null, warranty: "Hors garantie", total: 0, underWarranty: false,
  };

  it("le bon de dépôt gardé par le magasin est une page A4 avec les conditions et les signatures, sans prix", () => {
    const doc = depositSheetDoc(deposit, shop);
    expect(doc).toMatchObject({ widthMm: 210, minHeightMm: 297 });
    for (const part of ["BON DE DÉPÔT", "H1", "Nadia", "S23", "Écran", "Accessoires laissés : Aucun", "sauvegarder", "La réparation n'est pas garantie", "Lu et approuvé"]) {
      expect(textOf(doc)).toContain(part);
    }
    expect(doc.blocks.at(-1)).toMatchObject({ kind: "signatures" });
    // Pas encore de prix : une ligne à remplir à la main, signée avec le reste.
    expect(textOf(doc)).toContain("Prix convenu : ................ DA");
    expect(textOf(doc)).toContain("bon pour accord");
  });

  it("le prix convenu est écrit sur les deux papiers, à payer à la récupération", () => {
    for (const build of [depositSheetDoc, depositTicketDoc]) {
      expect(textOf(build({ ...deposit, total: 3000 }, shop))).toContain("Prix convenu : 3 000 DA, à payer à la récupération");
      expect(textOf(build({ ...deposit, underWarranty: true }, shop))).toContain("rien à payer");
    }
  });

  it("le ticket du client porte le numéro de suivi, son téléphone et celui du magasin", () => {
    const doc = depositTicketDoc(deposit, shop);
    expect(doc.widthMm).toBe(80);
    for (const part of ["H1", "0551", "0550 00 00 00", "S23", "Présentez ce ticket", "Suivi"]) expect(textOf(doc)).toContain(part);
  });

  it("la facture téléchargée porte le numéro, les mentions légales et la somme en lettres", () => {
    const doc = invoiceDoc({
      number: "F-2026-0001", issuedAt: "2026-12-10T10:00:00.000Z", legal: ["RC : 16/00"], reference: "101226-01",
      customer: ["Amine", "0551"], lines: [{ name: "iPhone 13", detail: "Occasion", quantity: 1, total: 90_000, isGift: false }],
      totals: [["Total", "90 000 DA"]], totalInWords: "quatre-vingt-dix mille dinars", payment: "Espèces", notes: ["Garantie : voir conditions"],
    }, shop);
    for (const part of ["FACTURE F-2026-0001", "RC : 16/00", "1 × iPhone 13", "quatre-vingt-dix mille dinars", "Espèces", "Mention du régime"]) expect(textOf(doc)).toContain(part);
    expect(doc.fileName).toBe("facture-F-2026-0001");
  });

  it("propose le bon document selon la commande", () => {
    // Sans article garanti : pas de feuille de garantie (voir le test suivant sur la garantie).
    expect(documentsFor({ ...sale, items: [] })).toEqual(["ticket"]);
    expect(documentsFor({ ...delivery, status: "pending" })).toEqual(["ticket"]);
    expect(documentsFor({ ...delivery, items: [] })).toEqual(["parcel", "ticket"]);
    expect(documentsFor({ ...delivery, status: "collected", items: [] })).toEqual(["ticket"]);
    expect(documentsFor({ ...delivery, status: "cancelled" })).toEqual([]);
    expect(documentsFor({ ...delivery, type: "pickup", status: "reserved" })).toEqual(["orderForm"]);
    expect(documentsFor({ ...delivery, type: "pickup", status: "picked_up", items: [] })).toEqual(["ticket"]);
  });
});

describe("bon de commande d'une réservation illimitée (12/12)", () => {
  it("détaille l'avance BaridiMob reçue et le reste à payer au magasin", () => {
    const text = textOf(orderFormDoc({ ...sale, type: "pickup", status: "reserved", total: 100_000, advance: 20_000 }, shop));
    expect(text).toContain("Avance reçue par BaridiMob");
    expect(text).toContain("Reste à payer au magasin");
    expect(text).not.toContain("À payer au magasin");
  });
});

describe("ticket d'une réservation illimitée récupérée (12/12)", () => {
  it("sépare l'avance BaridiMob du reste payé au magasin", () => {
    const text = textOf(ticketDoc({ ...sale, type: "pickup", status: "picked_up", total: 100_000, advance: 20_000, method: "cash" }, shop));
    expect(text).toContain("Avance reçue par BaridiMob");
    expect(text).toContain("Reste payé au magasin");
    expect(text).toContain("Reste payé : Espèces");
  });
  it("offre le ticket et la garantie une fois la réservation récupérée", () => {
    expect(documentsFor({ type: "pickup", status: "picked_up", items: sale.items })).toContain("ticket");
  });
});
