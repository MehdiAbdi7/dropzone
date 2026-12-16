import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import { storeCanRead } from "../orders/order.service.js";
import { getInvoiceSettings, issueInvoice, saveInvoiceSettings } from "./invoice.service.js";

export async function getSettings(_req: Request, res: Response) {
  res.json({ data: await getInvoiceSettings() });
}

export async function putSettings(req: Request, res: Response) {
  res.json({ data: await saveInvoiceSettings(req.body) });
}

// POST : la première ouverture attribue le numéro (un effet de bord), les suivantes sont sans effet.
export async function postInvoice(req: Request, res: Response) {
  // La même limite que la lecture d'une commande : sinon la facture d'une livraison serait un détour (16/12).
  if (res.locals.user!.role === "store_manager" && !(await storeCanRead(Number(req.params.id)))) {
    throw new AppError(403, "Accès refusé");
  }
  res.json({ data: await issueInvoice(Number(req.params.id), new Date(), res.locals.user!.role) });
}
