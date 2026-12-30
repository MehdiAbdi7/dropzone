import { Router } from "express";
import { offlineCounts, offlineVersions, registerDevice } from "./offline.service.js";

// Monté sous /admin, déjà protégé. Un téléphone s'y enregistre une fois et garde son numéro (H1, H2…).
export const offlineAdminRouter = Router();
offlineAdminRouter.post("/devices", async (_req, res) => {
  res.status(201).json({ data: await registerDevice(res.locals.user!.id) });
});

// Les versions des zones gardées sur le téléphone (13/12) : une lecture, pour savoir quoi retélécharger. Tout le personnel.
// `since` : le numéro du catalogue gardé par le téléphone, pour ne lui désigner que les pages à reprendre.
offlineAdminRouter.get("/offline/versions", async (req, res) => {
  const since = Number(req.query.since);
  const [versions, counts] = await Promise.all([offlineVersions(new Date(), Number.isInteger(since) && since > 0 ? since : undefined), offlineCounts()]);
  res.json({ data: { ...versions, counts } });
});
