import type { Request, Response } from "express";
import { checkCostPin, clearCostPin, getOfflineFingerprint, isCostPinSet, setCostPin, signUnlock } from "./costPin.service.js";

// Un code est-il réglé ? Tous les rôles du back-office le demandent pour savoir s'il faut cacher les prix d'achat.
// Seul le Gérant reçoit aussi l'empreinte, pour vérifier le code hors ligne : les autres n'ont pas les prix sur eux (13/12).
export async function getCostPinStatus(_req: Request, res: Response) {
  const configured = await isCostPinSet();
  const fingerprint = res.locals.user!.role === "admin" ? await getOfflineFingerprint() : null;
  res.json({ data: fingerprint ? { configured, fingerprint } : { configured } });
}

export async function postCostPinVerify(req: Request, res: Response) {
  await checkCostPin((req.body as { pin: string }).pin);
  res.json({ data: { ok: true, unlock: await signUnlock(res.locals.user!.id) } });
}

export async function putCostPin(req: Request, res: Response) {
  await setCostPin((req.body as { pin: string }).pin);
  res.json({ data: { configured: true } });
}

export async function deleteCostPin(_req: Request, res: Response) {
  await clearCostPin();
  res.json({ data: { configured: false } });
}
