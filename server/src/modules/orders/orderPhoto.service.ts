import { prisma } from "../../config/db.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import { imageTypeOf } from "../../utils/imageType.js";
import { lockOrder } from "./orderLock.js";

export const MAX_ORDER_PHOTOS = 4;

// Les photos de l'appareil (17/12) : ajoutées par le magasin tant que le client n'a pas confirmé, vues par le client sur
// son suivi. La base les efface au changement d'état (voir la migration).
export async function addOrderPhoto(orderId: number, file: Express.Multer.File | undefined) {
  if (!file) throw new AppError(400, "Choisissez une photo");
  const mimeType = imageTypeOf(file.buffer);
  if (!mimeType) throw new AppError(400, "La photo doit être au format JPEG, PNG ou WebP");
  const data = new Uint8Array(file.buffer);
  return prisma.$transaction(async (tx) => {
    // Le verrou : deux envois en même temps ne dépassent pas la limite, et une confirmation au même instant passe avant ou après.
    await lockOrder(tx, orderId);
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, select: { type: true, status: true, advancePaidAt: true, _count: { select: { photos: true } } } });
    const waiting = (order.type === "delivery" && order.status === "pending") || (order.type === "pickup" && order.status === "reserved" && !order.advancePaidAt);
    if (!waiting) throw new AppError(409, "Les photos s'ajoutent tant que la commande n'est pas confirmée");
    if (order._count.photos >= MAX_ORDER_PHOTOS) throw new AppError(409, `${MAX_ORDER_PHOTOS} photos au maximum par commande`);
    return tx.orderPhoto.create({ data: { orderId, mimeType, data }, select: { id: true } });
  });
}

export async function removeOrderPhoto(orderId: number, photoId: number) {
  const { count } = await prisma.orderPhoto.deleteMany({ where: { id: photoId, orderId } });
  if (count !== 1) throw new AppError(404, "Photo introuvable");
  return { id: photoId };
}

async function photosWhere(where: Prisma.OrderPhotoWhereInput) {
  const photos = await prisma.orderPhoto.findMany({ where, orderBy: { id: "asc" }, select: { id: true, mimeType: true, data: true } });
  return photos.map((photo) => ({ id: photo.id, mimeType: photo.mimeType, data: Buffer.from(photo.data).toString("base64") }));
}

export const getOrderPhotos = (orderId: number) => photosWhere({ orderId });

// Pour le client : `where` identifie sa commande (numéro + téléphone, ou numéro + compte), comme pour le reçu.
export async function getCustomerPhotos(where: Prisma.OrderWhereInput) {
  const order = await prisma.order.findFirst({ where, select: { id: true } });
  if (!order) throw new AppError(404, "Aucune commande ne correspond à ce numéro et ce téléphone");
  return photosWhere({ orderId: order.id });
}
