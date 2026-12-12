import { Router } from "express";
import { offlineVersions, registerDevice } from "./offline.service.js";

// Monté sous /admin, déjà protégé. Un téléphone s'y enregistre une fois et garde son numéro (H1, H2…).
export const offlineAdminRouter = Router();
offlineAdminRouter.post("/devices", async (_req, res) => {
  res.status(201).json({ data: await registerDevice(res.locals.user!.id) });
});

// Les versions des zones gardées sur le téléphone (13/12) : une lecture, pour savoir quoi retélécharger. Tout le personnel.
offlineAdminRouter.get("/offline/versions", async (_req, res) => {
  res.json({ data: await offlineVersions() });
});
