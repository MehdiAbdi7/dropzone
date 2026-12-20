import { Router } from "express";
import { optionalAuth, requireAuth } from "../../middlewares/auth.js";
import { uploadReceipt } from "../../middlewares/upload.js";
import { orderLimiter, photosLimiter, receiptLimiter, trackLimiter } from "../../middlewares/rateLimiters.js";
import { validate } from "../../middlewares/validate.js";
import { idParamsSchema } from "../../utils/idParams.js";
import { readOffline, replayable } from "../offline/offline.middleware.js";
import {
  deleteOrderPhoto,
  getAdminOrderOne,
  getAdminPhotos,
  getMyPhotos,
  postOrderPhoto,
  postTrackPhotos,
  getAdminReceipt,
  getPickupByNumber,
  getAdminOrders,
  getMine,
  getMineOne,
  patchOrder,
  patchStatus,
  postCollect,
  postOrder,
  postPhoneOrder,
  postAdvance,
  postAdvanceReceived,
  postBaridiNumber,
  postPickup,
  postMyReceipt,
  postPreview,
  postReceipt,
  postRefuseReceipt,
  postReturn,
  postSale,
  postTrack,
  removeOrder,
} from "./order.controller.js";
import {
  adminOrderListQuerySchema,
  collectBodySchema,
  createOrderSchema,
  editOrderBodySchema,
  orderNumberParamsSchema,
  orderPhotoParamsSchema,
  phoneOrderBodySchema,
  pickupBodySchema,
  pickupFindQuerySchema,
  previewBodySchema,
  receiptBodySchema,
  refuseReceiptSchema, advanceAmountSchema, advanceReceivedSchema,
  returnBodySchema,
  statusBodySchema,
  storeSaleBodySchema,
  trackOrderSchema,
} from "./order.schema.js";

export const orderRouter = Router();

orderRouter.post("/preview", validate({ body: previewBodySchema }), postPreview);
orderRouter.post("/", orderLimiter, optionalAuth, validate({ body: createOrderSchema }), postOrder);
orderRouter.post("/track", trackLimiter, validate({ body: trackOrderSchema }), postTrack);
// Les photos de l'appareil (17/12), demandées à part du suivi : même identité (numéro + téléphone), son propre compteur.
orderRouter.post("/track/photos", photosLimiter, validate({ body: trackOrderSchema }), postTrackPhotos);
// Le reçu BaridiMob (12/12) : une photo en multipart, lue avant la validation des champs (numéro et téléphone).
orderRouter.post("/receipt", receiptLimiter, uploadReceipt, validate({ body: receiptBodySchema }), postReceipt);
orderRouter.post("/mine/:number/receipt", receiptLimiter, requireAuth, uploadReceipt, validate({ params: orderNumberParamsSchema }), postMyReceipt);
orderRouter.get("/mine", requireAuth, getMine);
orderRouter.get("/mine/:number/photos", requireAuth, validate({ params: orderNumberParamsSchema }), getMyPhotos);
orderRouter.get("/mine/:number", requireAuth, validate({ params: orderNumberParamsSchema }), getMineOne);

// Monté sous /admin, déjà protégé.
export const orderAdminRouter = Router();
orderAdminRouter.get("/orders", validate({ query: adminOrderListQuerySchema }), getAdminOrders);
// Une commande reçue par téléphone, saisie par le vendeur (19/11) : « À confirmer » comme une commande du site.
// `readOffline` (09/12) : la même saisie, faite sans réseau et envoyée au retour de la connexion.
orderAdminRouter.post("/orders", readOffline("order"), validate({ body: phoneOrderBodySchema }), postPhoneOrder);
orderAdminRouter.get("/pickups/find", validate({ query: pickupFindQuerySchema }), getPickupByNumber);
orderAdminRouter.get("/orders/:id", validate({ params: idParamsSchema }), getAdminOrderOne);
// Modifier une commande après coup (15/11, lot 2) : stock, argent et trace suivent.
orderAdminRouter.patch(
  "/orders/:id",
  validate({ params: idParamsSchema, body: editOrderBodySchema }),
  patchOrder,
);
orderAdminRouter.delete("/orders/:id", validate({ params: idParamsSchema }), removeOrder);
orderAdminRouter.patch(
  "/orders/:id/status",
  replayable,
  validate({ params: idParamsSchema, body: statusBodySchema }),
  patchStatus,
);
// Une vente saisie au comptoir, encaissée dans la caisse du jour (16/11, lot 3).
orderAdminRouter.post("/sales", readOffline("order"), validate({ body: storeSaleBodySchema }), postSale);
// Encaisser une livraison livrée : l'argent est arrivé, hors caisse (17/11, lot 4).
orderAdminRouter.post(
  "/orders/:id/collect",
  replayable,
  validate({ params: idParamsSchema, body: collectBodySchema }),
  postCollect,
);
// Un colis qui revient : le stock revient, DropZone paie les frais de retour qu'on saisit (17/11).
orderAdminRouter.post(
  "/orders/:id/return",
  replayable,
  validate({ params: idParamsSchema, body: returnBodySchema }),
  postReturn,
);
// Valider un retrait au comptoir : le client paie, l'argent entre dans la caisse du jour (14/11).
orderAdminRouter.post(
  "/orders/:id/pickup",
  replayable,
  validate({ params: idParamsSchema, body: pickupBodySchema }),
  postPickup,
);

// La réservation illimitée (18/11) : envoyer le numéro BaridiMob au client, puis confirmer l'avance reçue.
orderAdminRouter.post("/orders/:id/baridi-number", replayable, validate({ params: idParamsSchema }), postBaridiNumber);
orderAdminRouter.post("/orders/:id/advance", validate({ params: idParamsSchema, body: advanceAmountSchema }), postAdvance);
orderAdminRouter.post("/orders/:id/advance-received", replayable, validate({ params: idParamsSchema, body: advanceReceivedSchema }), postAdvanceReceived);
orderAdminRouter.get("/orders/:id/receipt", validate({ params: idParamsSchema }), getAdminReceipt);
orderAdminRouter.post("/orders/:id/receipt/refuse", validate({ params: idParamsSchema, body: refuseReceiptSchema }), postRefuseReceipt);
orderAdminRouter.get("/orders/:id/photos", validate({ params: idParamsSchema }), getAdminPhotos);
orderAdminRouter.post("/orders/:id/photos", uploadReceipt, validate({ params: idParamsSchema }), postOrderPhoto);
orderAdminRouter.delete("/orders/:id/photos/:photoId", validate({ params: orderPhotoParamsSchema }), deleteOrderPhoto);
