import { Router } from "express";
import { validate } from "../../middlewares/validate.js";
import {
  deleteDayHours,
  getAdminReservation,
  getHours,
  getOnlineOrders,
  getPublicReservation,
  putAdminReservation,
  putDayHours,
  putHours,
  putOnlineOrders,
} from "./store.controller.js";
import {
  dayHoursSchema,
  dayQuerySchema,
  onlineOrdersSchema,
  reservationSettingsSchema,
  storeHoursSchema,
} from "./store.schema.js";

export const storeRouter = Router();
storeRouter.get("/hours", getHours);
storeRouter.get("/online-orders", getOnlineOrders);
storeRouter.get("/reservation", getPublicReservation);

// Monté sous /admin, déjà protégé.
export const storeAdminRouter = Router();
storeAdminRouter.put("/store/hours", validate({ body: storeHoursSchema }), putHours);
storeAdminRouter.put("/store/day-hours", validate({ body: dayHoursSchema }), putDayHours);
storeAdminRouter.delete("/store/day-hours", validate({ query: dayQuerySchema }), deleteDayHours);
// La pause des commandes en ligne (09/12) : tout le comptoir peut la poser, car en cas de panne c'est celui qui a encore du réseau.
storeAdminRouter.put("/store/online-orders", validate({ body: onlineOrdersSchema }), putOnlineOrders);
// L'avance et le numéro BaridiMob de la réservation illimitée : l'admin seul (la table des droits les ferme par défaut).
storeAdminRouter.get("/store/reservation", getAdminReservation);
storeAdminRouter.put("/store/reservation", validate({ body: reservationSettingsSchema }), putAdminReservation);
