// Les trois emails au client (29/12) : sa commande, le dépôt de son appareil, son appareil prêt. Des fonctions sans effet : les données
// entrent, le sujet et les deux versions (texte et HTML) sortent. Tout ce que quelqu'un a saisi est échappé dans le HTML.
import type { Mail } from "../../config/mail.js";

const price = (amount: number) => `${amount.toLocaleString("fr-FR").replace(/\s/g, " ")} DA`;
export const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

// Le numéro et le téléphone voyagent après le « # » : cette partie de l'adresse n'est jamais envoyée au serveur, donc jamais écrite dans
// ses journaux (les deux ensemble ouvrent le suivi).
export function trackingLink(site: string, kind: "order" | "repair", reference: string, phone: string) {
  const type = kind === "repair" ? "type=reparation&" : "";
  return `${site.replace(/\/$/, "")}/suivi?${type}numero=${encodeURIComponent(reference)}#tel=${encodeURIComponent(phone)}`;
}

type Block = { title: string; name: string; intro: string; rows: [string, string][]; link: string; button: string };

function compose(to: string, subject: string, { title, name, intro, rows, link, button }: Block): Mail {
  const hello = `Bonjour ${name},`;
  const text = [hello, "", intro, "", ...rows.map(([label, value]) => `${label} : ${value}`), "", `${button} : ${link}`, "", "DropZone, Vieux Kouba, Alger"].join("\n");
  const lines = rows
    .map(([label, value]) => `<tr><td style="padding:6px 12px 6px 0;color:#667085;vertical-align:top">${escapeHtml(label)}</td><td style="padding:6px 0;font-weight:600">${escapeHtml(value)}</td></tr>`)
    .join("");
  // Des styles sur chaque balise : les messageries ignorent les feuilles de style.
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#101828">
<h1 style="font-size:20px;color:#1437d8">${escapeHtml(title)}</h1>
<p>${escapeHtml(hello)}</p>
<p>${escapeHtml(intro)}</p>
<table style="border-collapse:collapse;width:100%">${lines}</table>
<p style="margin:24px 0"><a href="${escapeHtml(link)}" style="background:#1437d8;color:#ffffff;padding:12px 24px;border-radius:999px;text-decoration:none;font-weight:bold">${escapeHtml(button)}</a></p>
<p style="color:#667085;font-size:13px">DropZone, Vieux Kouba, Alger</p>
</div>`;
  return { to, subject, text, html };
}

export type OrderMailData = {
  email: string;
  fullName: string;
  phone: string;
  reference: string;
  items: { name: string; quantity: number; unitPrice: number; isGift: boolean }[];
  shippingFee: number;
  total: number;
  // L'adresse d'une livraison ; null pour une réservation au magasin.
  delivery: { wilaya: string; commune: string; address: string } | null;
};

export function orderMail(site: string, order: OrderMailData): Mail {
  return compose(order.email, `Votre commande ${order.reference} chez DropZone`, {
    title: "Commande enregistrée",
    name: order.fullName,
    intro: order.delivery
      ? "Nous avons bien reçu votre commande. Le magasin vous appelle pour la confirmer."
      : "Votre réservation est enregistrée. Consultez le suivi pour l'avance et le retrait au magasin.",
    rows: [
      ["Commande", order.reference],
      ...order.items.map((item): [string, string] => [item.isGift ? "Cadeau" : "Article", `${item.quantity > 1 ? `${item.quantity} × ` : ""}${item.name}${item.isGift ? "" : ` (${price(item.unitPrice)})`}`]),
      ...(order.delivery
        ? ([["Livraison", price(order.shippingFee)], ["Adresse", `${order.delivery.address}, ${order.delivery.commune}, ${order.delivery.wilaya}`]] as [string, string][])
        : []),
      ["Total", price(order.total)],
    ],
    link: trackingLink(site, "order", order.reference, order.phone),
    button: "Suivre ma commande",
  });
}

export type RepairMailData = {
  email: string;
  fullName: string;
  phone: string;
  reference: string;
  deviceName: string;
  issue: string;
  // Ce qui reste à payer quand l'appareil est prêt ; 0 sous garantie ou sans frais.
  amountDue: number;
};

export function repairMail(site: string, repair: RepairMailData, step: "received" | "ready"): Mail {
  const ready = step === "ready";
  return compose(repair.email, ready ? `Votre appareil est prêt (${repair.reference})` : `Votre appareil est bien arrivé (${repair.reference})`, {
    title: ready ? "Votre appareil est prêt" : "Appareil déposé",
    name: repair.fullName,
    intro: ready ? "Vous pouvez venir le récupérer au magasin." : "Nous avons bien reçu votre appareil. Vous pouvez suivre sa réparation en ligne.",
    rows: [
      ["Réparation", repair.reference],
      ["Appareil", repair.deviceName],
      ["Panne", repair.issue],
      ...(ready && repair.amountDue > 0 ? ([["À payer", price(repair.amountDue)]] as [string, string][]) : []),
    ],
    link: trackingLink(site, "repair", repair.reference, repair.phone),
    button: "Suivre ma réparation",
  });
}
