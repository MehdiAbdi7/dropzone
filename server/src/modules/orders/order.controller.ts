import { AppError } from "../../utils/AppError.js";
import type { PickupFindQuery } from "./order.schema.js";
import type { Request, Response } from "express";
import type { AdminOrderListQuery } from "./order.schema.js";
import { addOrderPhoto, getCustomerPhotos, getOrderPhotos, removeOrderPhoto } from "./orderPhoto.service.js";
import { getReceipt, refuseReceipt, sendReceipt } from "./orderReceipt.service.js";
import {
  changeOrderStatus,
  collectDelivery,
  createOrder,
  returnDelivery,
  findPickup,
  getAdminOrder,
  storeCanRead,
  getMyOrder,
  listAdminOrders,
  listMyOrders,
  previewCart,
  trackOrder,
  receiveAdvance,
  setAdvance,
  shareBaridiNumber,
  validatePickup,
} from "./order.service.js";
import { actedAt, offlineOf } from "../offline/offline.middleware.js";
import { deleteOrder, editOrder } from "./orderEdit.service.js";
import { createPhoneOrder } from "./phoneOrder.service.js";
import { createStoreSale } from "./storeSale.service.js";

// La commande prise par téléphone (19/11) : saisie au back-office, au nom de l'employé connecté.
export async function postPhoneOrder(req: Request, res: Response) {
  const offline = offlineOf(res);
  res.status(201).json({ data: await createPhoneOrder(req.body, res.locals.user!.id, offline?.soldAt, offline) });
}

// La vente au magasin (16/11, lot 3) : créée et encaissée au comptoir.
export async function postSale(req: Request, res: Response) {
  const offline = offlineOf(res);
  res.status(201).json({ data: await createStoreSale(req.body, res.locals.user!.id, offline?.soldAt, offline) });
}

export async function postPreview(req: Request, res: Response) {
  res.json({ data: await previewCart(req.body.items, req.body.fulfillment) });
}

export async function postOrder(req: Request, res: Response) {
  res.status(201).json({ data: await createOrder(req.body, res.locals.user?.id) });
}

export async function postTrack(req: Request, res: Response) {
  res.json({ data: await trackOrder(req.body.number, req.body.phone) });
}

export async function getMine(_req: Request, res: Response) {
  res.json({ data: await listMyOrders(res.locals.user!.id) });
}

export async function getMineOne(req: Request, res: Response) {
  res.json({ data: await getMyOrder(res.locals.user!.id, Number(req.params.number)) });
}

export async function getAdminOrders(_req: Request, res: Response) {
  res.json(await listAdminOrders(res.locals.query as AdminOrderListQuery));
}

export async function getAdminOrderOne(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (res.locals.user!.role === "store_manager" && !(await storeCanRead(id))) {
    throw new AppError(403, "Accès refusé");
  }
  res.json({ data: await getAdminOrder(id) });
}

export async function getPickupByNumber(_req: Request, res: Response) {
  res.json({ data: await findPickup((res.locals.query as PickupFindQuery).number) });
}

export async function postPickup(req: Request, res: Response) {
  res.json({
    data: await validatePickup(Number(req.params.id), req.body.method, res.locals.user!.id, req.body.prices, actedAt(res)),
  });
}

export async function postCollect(req: Request, res: Response) {
  res.json({ data: await collectDelivery(Number(req.params.id), req.body.method, res.locals.user!.id, actedAt(res)) });
}

export async function postReturn(req: Request, res: Response) {
  res.json({ data: await returnDelivery(Number(req.params.id), req.body.fee, req.body.method, res.locals.user!.id, actedAt(res)) });
}

export async function patchOrder(req: Request, res: Response) {
  res.json({ data: await editOrder(Number(req.params.id), req.body, res.locals.user!.id) });
}

export async function removeOrder(req: Request, res: Response) {
  res.json({ data: await deleteOrder(Number(req.params.id), res.locals.user!.id) });
}

export async function patchStatus(req: Request, res: Response) {
  res.json({
    data: await changeOrderStatus(Number(req.params.id), req.body.status, res.locals.user!.id, req.body.prices),
  });
}

export async function postBaridiNumber(req: Request, res: Response) {
  res.json({ data: await shareBaridiNumber(Number(req.params.id), actedAt(res)) });
}

export async function postAdvance(req: Request, res: Response) {
  res.json({ data: await setAdvance(Number(req.params.id), req.body.amount) });
}

export async function postAdvanceReceived(req: Request, res: Response) {
  res.json({ data: await receiveAdvance(Number(req.params.id), res.locals.user!.id, req.body.method, actedAt(res)) });
}

// Le reçu BaridiMob (12/12) : le client l'envoie (numéro + téléphone, ou depuis son compte), le magasin le lit et peut le refuser.
export async function postReceipt(req: Request, res: Response) {
  const { number, phone } = req.body;
  res.status(201).json({ data: await sendReceipt({ ...number, phone, type: "pickup" }, req.file) });
}
export async function postMyReceipt(req: Request, res: Response) {
  res.status(201).json({ data: await sendReceipt({ userId: res.locals.user!.id, number: Number(req.params.number) }, req.file) });
}
export async function getAdminReceipt(req: Request, res: Response) {
  res.json({ data: await getReceipt(Number(req.params.id)) });
}
export async function postRefuseReceipt(req: Request, res: Response) {
  res.json({ data: await refuseReceipt(Number(req.params.id), req.body.reason) });
}

// Les photos de l'appareil (17/12) : le magasin les ajoute et les retire, le client les regarde sur son suivi.
export async function postOrderPhoto(req: Request, res: Response) {
  res.status(201).json({ data: await addOrderPhoto(Number(req.params.id), req.file) });
}
export async function getAdminPhotos(req: Request, res: Response) {
  res.json({ data: await getOrderPhotos(Number(req.params.id)) });
}
export async function deleteOrderPhoto(req: Request, res: Response) {
  res.json({ data: await removeOrderPhoto(Number(req.params.id), Number(req.params.photoId)) });
}
export async function postTrackPhotos(req: Request, res: Response) {
  const { number, phone } = req.body;
  res.json({ data: await getCustomerPhotos({ ...number, phone, type: { in: ["delivery", "pickup"] } }) });
}
export async function getMyPhotos(req: Request, res: Response) {
  res.json({ data: await getCustomerPhotos({ userId: res.locals.user!.id, number: Number(req.params.number) }) });
}
