import { CONDITION_LABELS } from "@/config/catalog";
import { warrantyLabel } from "@/config/warranty";
import type { Invoice } from "@/features/admin/api/invoiceApi";
import { invoiceDoc } from "@/lib/documents/documents";
import { downloadDoc } from "@/lib/documents/pdf";
import { formatOptions, formatPrice } from "@/lib/format";
import { tradeInName, tradeInState } from "@/lib/tradeIn";
import { customerAddress, exchangeText, legalLines, lineCodes, paymentText } from "./invoiceView";

// La facture en fichier (10/12) : les mêmes informations que la feuille A4 à l'écran.
export function downloadInvoice(invoice: Invoice) {
  const { shop, customer, vat } = invoice;
  const totals: [string, string][] = [["Sous-total", formatPrice(invoice.subtotal)]];
  if (invoice.order.type === "delivery") totals.push(["Livraison", invoice.shippingFee === 0 ? "Offerte" : formatPrice(invoice.shippingFee)]);
  if (invoice.discount > 0) totals.push(["Réduction accordée (déjà déduite)", `−${formatPrice(invoice.discount)}`]);
  const returned = invoice.tradeIns.map((tradeIn) => ({ ...tradeIn, received: tradeIn.received ?? { color: tradeIn.color } }));
  for (const device of returned) totals.push([`Repris : ${tradeInName(device)}`, formatPrice(device.price)]);
  const vatAmount = vat?.amount ?? 0;
  totals.push(["Total hors taxe", formatPrice(invoice.total - vatAmount)], [vat ? `TVA ${vat.rate} %` : "TVA", formatPrice(vatAmount)]);
  totals.push([vat ? "Total TTC" : "Total", formatPrice(invoice.total)]);

  const doc = invoiceDoc(
    {
      number: invoice.number,
      issuedAt: invoice.issuedAt,
      reference: invoice.order.reference,
      legal: [shop.legalForm, shop.email, ...legalLines(shop)].filter(Boolean),
      customer: [customer.fullName, customer.phone, customerAddress(customer) ?? ""].filter(Boolean),
      lines: invoice.lines.map((line) => ({
        name: line.name,
        detail: [CONDITION_LABELS[line.condition], Object.keys(line.options).length ? formatOptions(line.options) : "", warrantyLabel(line.warrantyMonths) ?? "", lineCodes(line), line.conditionReport ?? ""]
          .filter(Boolean)
          .join(" · "),
        quantity: line.quantity,
        total: line.lineTotal,
        isGift: line.isGift,
      })),
      totals,
      totalInWords: invoice.totalInWords,
      payment: paymentText(invoice),
      notes: [
        ...returned.map((device) => {
          const state = tradeInState(device.received);
          return state.length ? `${tradeInName(device)} : ${state.join(". ")}` : "";
        }),
        invoice.difference === null ? "" : exchangeText(invoice.difference),
        invoice.limitationsAccepted ? "Le client a pris connaissance des limitations des appareils reconditionnés et les accepte." : "",
        invoice.note ? `Remarque : ${invoice.note}` : "",
        invoice.warrantyTerms ? `Conditions de garantie et de retour : ${invoice.warrantyTerms}` : "",
        shop.rib ? `RIB : ${shop.rib}` : "",
      ].filter(Boolean),
    },
    // La TVA est déjà dans les totaux ci-dessus : il ne reste au document que la mention et le bas de page.
    { shopName: shop.name, address: shop.address, phones: shop.phones, instagram: shop.instagram, footerNote: invoice.footerNote, fiscalMention: vat ? "" : (invoice.fiscalMention ?? "") },
  );
  return downloadDoc(doc);
}
