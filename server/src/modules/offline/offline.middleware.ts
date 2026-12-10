import type { NextFunction, Request, Response } from "express";
import { prisma } from "../../config/db.js";
import { AppError } from "../../utils/AppError.js";
import { acceptSoldAt, actionSchema, offlineSchema, type OfflineStamp } from "./offline.service.js";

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

// L'heure du geste rejoué, ou rien pour un geste fait en ligne (le service prend alors l'heure du serveur).
export const actedAt = (res: Response): Date | undefined => res.locals.actedAt;

// Posé sur les routes des étapes, avant leur validation. Il lit et retire le bloc `offlineAction`, puis :
//  - geste déjà appliqué : répond « déjà fait » sans rien refaire (une pièce ne s'ajoute pas deux fois) ;
//  - sinon il le laisse passer et ne le retient QUE s'il a réussi : un refus pourra être renvoyé après correction.
export async function replayable(req: Request, res: Response, next: NextFunction) {
  const raw = req.body?.offlineAction;
  if (raw === undefined) return next();
  const parsed = actionSchema.safeParse(raw);
  if (!parsed.success) {
    throw new AppError(400, parsed.error.issues[0]?.message ?? "Opération hors ligne invalide");
  }
  delete req.body.offlineAction;
  const { id, at } = parsed.data;
  if (await prisma.offlineAction.findUnique({ where: { id } })) {
    res.json({ data: { replayed: true } });
    return;
  }
  res.locals.actedAt = acceptSoldAt(at);
  const send = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode >= 400) return send(body);
    // Écrit AVANT la réponse : le téléphone ne retire le geste de sa file qu'une fois qu'il est retenu.
    prisma.offlineAction
      .createMany({ data: { id }, skipDuplicates: true })
      .catch((error) => console.error("Geste hors ligne non retenu", error))
      .finally(() => send(body));
    return res;
  };
  next();
}
