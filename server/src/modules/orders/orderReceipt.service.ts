import { prisma } from "../../config/db.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";

// Le reçu BaridiMob (12/12). Le client photographie son reçu, son navigateur réduit la photo (200 Ko environ), le serveur la
// garde dans la base (table à part, privée) ; le magasin la voit sur la fiche de la réservation, la compare à son propre
// BaridiMob, puis confirme l'avance (« Avance reçue ») ou refuse le reçu avec un motif que le client lit sur son suivi.
// Une photo peut être truquée : elle aide à retrouver le virement, elle ne le prouve pas.

// Le type est lu dans les premiers octets, jamais pris sur la parole du client.
function imageTypeOf(bytes: Buffer): "image/jpeg" | "image/png" | "image/webp" | null {
  if (bytes.length > 12 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length > 12 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (bytes.length > 12 && bytes.subarray(0, 4).toString("latin1") === "RIFF" && bytes.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  return null;
}

// Un reçu n'a de sens que pour une réservation illimitée encore réservée, dont le numéro BaridiMob a été envoyé et dont
// l'avance n'est pas encore reçue.
const WAITING_FOR_ADVANCE = { type: "pickup", status: "reserved", reservationMode: "unlimited", baridiSharedAt: { not: null }, advancePaidAt: null } as const;

// `where` identifie la commande : numéro + téléphone (suivi sans compte) ou numéro + compte (espace client). Un numéro faux et un
// téléphone faux répondent pareil.
export async function sendReceipt(where: Prisma.OrderWhereInput, file: Express.Multer.File | undefined, now: Date = new Date()) {
  if (!file) throw new AppError(400, "Choisissez la photo de votre reçu");
  const mimeType = imageTypeOf(file.buffer);
  if (!mimeType) throw new AppError(400, "La photo doit être au format JPEG, PNG ou WebP");
  const order = await prisma.order.findFirst({ where, select: { id: true, type: true, status: true, reservationMode: true, baridiSharedAt: true, advancePaidAt: true } });
  if (!order) throw new AppError(404, "Aucune commande ne correspond à ce numéro et ce téléphone");
  if (order.advancePaidAt) throw new AppError(409, "Votre avance est déjà reçue, il n'y a rien à envoyer");
  if (order.type !== "pickup" || order.reservationMode !== "unlimited" || order.status !== "reserved" || !order.baridiSharedAt) {
    throw new AppError(409, "Cette commande n'attend pas de reçu pour le moment");
  }
  const data = new Uint8Array(file.buffer);
  await prisma.orderReceipt.upsert({
    where: { orderId: order.id },
    create: { orderId: order.id, mimeType, data, uploadedAt: now },
    update: { mimeType, data, uploadedAt: now, refusedAt: null, refusalReason: null },
  });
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
  return { orderId, refusedAt: now };
}
