import { advanceDeadline } from "./reservations.js";
import { prisma } from "../../config/db.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import { imageTypeOf } from "../../utils/imageType.js";

// Le reçu BaridiMob (12/12). Le client photographie son reçu, son navigateur réduit la photo (200 Ko environ), le serveur la
// garde dans la base (table à part, privée) ; le magasin la voit sur la fiche de la réservation, la compare à son propre
// BaridiMob, puis confirme l'avance (« Avance reçue ») ou refuse le reçu avec un motif que le client lit sur son suivi.
// Une photo peut être truquée : elle aide à retrouver le virement, elle ne le prouve pas.

// Un reçu n'a de sens que pour une réservation illimitée encore réservée, dont le numéro BaridiMob a été envoyé et dont
// l'avance n'est pas encore reçue.
const WAITING_FOR_ADVANCE = { type: "pickup", status: "reserved", reservationMode: "unlimited", baridiSharedAt: { not: null }, advancePaidAt: null } as const;

// `where` identifie la commande : numéro + téléphone (suivi sans compte) ou numéro + compte (espace client). Un numéro faux et un
// téléphone faux répondent pareil.
export async function sendReceipt(where: Prisma.OrderWhereInput, file: Express.Multer.File | undefined, now: Date = new Date()) {
  if (!file) throw new AppError(400, "Choisissez la photo de votre reçu");
  const mimeType = imageTypeOf(file.buffer);
  if (!mimeType) throw new AppError(400, "La photo doit être au format JPEG, PNG ou WebP");
  const order = await prisma.order.findFirst({ where, select: { id: true, type: true, status: true, reservationMode: true, baridiSharedAt: true, advancePaidAt: true, reservedUntil: true } });
  if (!order) throw new AppError(404, "Aucune commande ne correspond à ce numéro et ce téléphone");
  if (order.advancePaidAt) throw new AppError(409, "Votre avance est déjà reçue, il n'y a rien à envoyer");
  if (order.type !== "pickup" || order.reservationMode !== "unlimited" || order.status !== "reserved" || !order.baridiSharedAt) {
    throw new AppError(409, "Cette commande n'attend pas de reçu pour le moment");
  }
  if (order.reservedUntil && order.reservedUntil <= now) {
    throw new AppError(409, "Le délai d'un jour est passé, appelez le magasin");
  }
  const data = new Uint8Array(file.buffer);
  await prisma.orderReceipt.upsert({
    where: { orderId: order.id },
    create: { orderId: order.id, mimeType, data, uploadedAt: now },
    update: { mimeType, data, uploadedAt: now, refusedAt: null, refusalReason: null },
  });
  // Reçu envoyé à temps : le délai s'arrête, c'est au magasin de vérifier.
  await prisma.order.update({ where: { id: order.id }, data: { reservedUntil: null } });
  // La même forme que dans le suivi : l'écran du client en déduit « envoyé, en cours de vérification ».
  return { uploadedAt: now, refusedAt: null, refusalReason: null };
}

// Pour le magasin : l'image et son état, ou `null` si le client n'en a pas envoyé.
export async function getReceipt(orderId: number) {
  const receipt = await prisma.orderReceipt.findUnique({ where: { orderId } });
  if (!receipt) return null;
  return {
    mimeType: receipt.mimeType,
    data: Buffer.from(receipt.data).toString("base64"),
    uploadedAt: receipt.uploadedAt,
    refusedAt: receipt.refusedAt,
    refusalReason: receipt.refusalReason,
  };
}

// Le magasin refuse le reçu (illisible, mauvais montant…) : le client le lit sur son suivi et en envoie un autre.
export async function refuseReceipt(orderId: number, reason: string, now: Date = new Date()) {
  const { count } = await prisma.orderReceipt.updateMany({
    where: { orderId, refusedAt: null, order: WAITING_FOR_ADVANCE },
    data: { refusedAt: now, refusalReason: reason },
  });
  if (count !== 1) {
    const receipt = await prisma.orderReceipt.findUnique({ where: { orderId }, select: { refusedAt: true } });
    if (!receipt) throw new AppError(404, "Le client n'a envoyé aucun reçu");
    throw new AppError(409, receipt.refusedAt ? "Ce reçu est déjà refusé" : "L'avance de cette réservation est déjà reçue");
  }
  // Refusé : le client a de nouveau un jour pour en envoyer un autre.
  await prisma.order.update({ where: { id: orderId }, data: { reservedUntil: advanceDeadline(now) } });
  return { orderId, refusedAt: now };
}
