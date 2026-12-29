// L'envoi des emails au client (29/12). Un email ne fait jamais échouer le geste : la commande ou la fiche est déjà enregistrée quand on
// envoie, et une panne s'écrit seulement dans les journaux.
import { prisma } from "../../config/db.js";
import { sendMail, type Mail } from "../../config/mail.js";
import { siteUrl } from "../auth/registrationMails.js";
import { orderMail, repairMail, type OrderMailData, type RepairMailData } from "./templates.js";

// N'importe qui peut taper l'email d'un autre dans une commande : au plus 10 emails par adresse et par jour. Et sous le plafond de Gmail
// (environ 500 par jour) pour tout le site.
export const PER_ADDRESS_PER_DAY = 10;
const ALL_PER_DAY = 450;
const DAY = 24 * 60 * 60 * 1000;

async function deliverToCustomer(mail: Mail) {
  try {
    const since = new Date(Date.now() - DAY);
    // Rangés sous « client:adresse » : ils ne bloquent pas la demande d'un code d'inscription à la même adresse.
    const key = `client:${mail.to}`;
    if ((await prisma.emailSend.count({ where: { email: key, sentAt: { gt: since } } })) >= PER_ADDRESS_PER_DAY) return;
    if ((await prisma.emailSend.count({ where: { sentAt: { gt: since } } })) >= ALL_PER_DAY) {
      console.error("Plafond d'emails du jour atteint : email client non envoyé");
      return;
    }
    await prisma.emailSend.create({ data: { email: key } });
    await sendMail(mail);
  } catch (error) {
    console.error("Email client non envoyé :", error instanceof Error ? error.message : error);
  }
}

export const sendOrderMail = (order: Omit<OrderMailData, "email"> & { email?: string | null }) =>
  order.email ? deliverToCustomer(orderMail(siteUrl(), { ...order, email: order.email })) : Promise.resolve();

export const sendRepairMail = (repair: Omit<RepairMailData, "email"> & { email?: string | null }, step: "received" | "ready") =>
  repair.email ? deliverToCustomer(repairMail(siteUrl(), { ...repair, email: repair.email }, step)) : Promise.resolve();
