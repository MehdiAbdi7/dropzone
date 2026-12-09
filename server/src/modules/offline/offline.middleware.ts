import type { NextFunction, Request, Response } from "express";
import { prisma } from "../../config/db.js";
import { AppError } from "../../utils/AppError.js";
import { acceptSoldAt, offlineSchema, type OfflineStamp } from "./offline.service.js";

// Ce que le middleware a gardé pour le contrôleur : le bloc hors ligne de l'opération, ou rien pour une opération faite en ligne.
export const offlineOf = (res: Response): OfflineStamp | undefined => res.locals.offline;

// Posé AVANT la validation des quatre routes qui acceptent une opération hors ligne. Il lit le bloc `offline` du corps (et
// le retire, pour que le schéma de la route reste inchangé), puis :
//  - si cette opération a déjà été reçue (même clientId), répond tout de suite « déjà enregistrée » avec son numéro : le
//    téléphone la retire de sa file et rien n'est créé deux fois ;
//  - sinon, garde le bloc dans `res.locals.offline` pour que le service numérote la vente avec le numéro du téléphone.
export function readOffline(kind: "order" | "repair") {
  return async (req: Request, res: Response, next: NextFunction) => {
    const raw = req.body?.offline;
    if (raw === undefined) return next();
    const parsed = offlineSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message ?? "Opération hors ligne invalide");
    }
    delete req.body.offline;
    const { clientId, device, seq, soldAt } = parsed.data;

    const select = { id: true, number: true, reference: true } as const;
    const existing =
      kind === "order"
        ? await prisma.order.findUnique({ where: { clientId }, select })
        : await prisma.repair.findUnique({ where: { clientId }, select });
    if (existing) {
      res.json({ data: { ...existing, replayed: true } });
      return;
    }
    // Une première tentative faite en ligne (sans numéro H) garde l'heure du serveur : seule une vente rejouée a une heure passée.
    res.locals.offline =
      device !== undefined && seq !== undefined
        ? { clientId, device, seq, soldAt: acceptSoldAt(soldAt) }
        : { clientId, soldAt: new Date() };
    next();
  };
}
