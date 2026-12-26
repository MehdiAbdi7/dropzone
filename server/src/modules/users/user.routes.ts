import { Router } from "express";
import { validate } from "../../middlewares/validate.js";
import { getCustomerOrders, getCustomers, removeCustomer } from "./user.controller.js";
import { customerListQuerySchema, customerParamsSchema } from "./user.schema.js";

// Monté sous /admin, déjà protégé par requireAuth et requireRole("admin").
export const userAdminRouter = Router();
userAdminRouter.get("/customers", validate({ query: customerListQuerySchema }), getCustomers);
userAdminRouter.get("/customers/:id/orders", validate({ params: customerParamsSchema }), getCustomerOrders);
// Un nouveau mot de passe pour un client qui a oublié le sien (15/11).
userAdminRouter.delete("/customers/:id", validate({ params: customerParamsSchema }), removeCustomer);
