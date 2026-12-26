import { Router } from "express";
import { validate } from "../../middlewares/validate.js";
import { idParamsSchema } from "../../utils/idParams.js";
import { getCustomerOrders, getCustomers } from "./user.controller.js";
import { customerListQuerySchema } from "./user.schema.js";

// Monté sous /admin, déjà protégé par requireAuth et requireRole("admin").
export const userAdminRouter = Router();
userAdminRouter.get("/customers", validate({ query: customerListQuerySchema }), getCustomers);
userAdminRouter.get("/customers/:id/orders", validate({ params: idParamsSchema }), getCustomerOrders);
// Un nouveau mot de passe pour un client qui a oublié le sien (15/11).
