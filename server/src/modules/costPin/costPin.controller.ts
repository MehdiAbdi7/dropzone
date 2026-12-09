import type { Request, Response } from "express";
import { ROLE_RANK } from "../../middlewares/access.js";
import { checkCostPin, clearCostPin, getOfflineFingerprint, isCostPinSet, setCostPin } from "./costPin.service.js";

// Un code est-il réglé ? Tous les rôles du back-office le demandent pour savoir s'il faut cacher les prix d'achat.
// Le comptoir et l'admin reçoivent aussi l'empreinte, pour vérifier le code hors ligne ; pas le technicien.
export async function getCostPinStatus(_req: Request, res: Response) {
  const configured = await isCostPinSet();
  const fingerprint = ROLE_RANK[res.locals.user!.role] >= ROLE_RANK.seller ? await getOfflineFingerprint() : null;
  res.json({ data: fingerprint ? { configured, fingerprint } : { configured } });
}

export async function postCostPinVerify(req: Request, res: Response) {
  await checkCostPin((req.body as { pin: string }).pin);
  res.json({ data: { ok: true } });
}

export async function putCostPin(req: Request, res: Response) {
  await setCostPin((req.body as { pin: string }).pin);
  res.json({ data: { configured: true } });
}

export async function deleteCostPin(_req: Request, res: Response) {
  await clearCostPin();
  res.json({ data: { configured: false } });
}
