import { Router } from "express";
import { registerDevice } from "./offline.service.js";

// Monté sous /admin, déjà protégé. Un téléphone s'y enregistre une fois et garde son numéro (H1, H2…).
export const offlineAdminRouter = Router();
offlineAdminRouter.post("/devices", async (_req, res) => {
  res.status(201).json({ data: await registerDevice(res.locals.user!.id) });
});
