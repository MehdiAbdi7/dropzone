import type { Request, Response } from "express";
import type { z } from "zod";
import type { tradeInListQuerySchema } from "./exchange.schema.js";
import { offlineOf } from "../offline/offline.middleware.js";
import { createExchange, listTradeIns, publishTradeIn, updateTradeIn } from "./exchange.service.js";
import { dismantleTradeIn, useTradeInPart } from "./tradeInParts.service.js";

export async function postExchange(req: Request, res: Response) {
  const offline = offlineOf(res);
  res.status(201).json({ data: await createExchange(req.body, res.locals.user!.id, offline?.soldAt, offline) });
}

export async function getTradeIns(_req: Request, res: Response) {
  const { status } = res.locals.query as z.infer<typeof tradeInListQuerySchema>;
  const rows = await listTradeIns(status);
  // Le prix de reprise est un coût au nom trop courant pour être retiré partout : il l'est ici (16/12).
  res.json({ data: res.locals.seesCosts ? rows : rows.map((row) => ({ ...row, price: undefined })) });
}

export async function postPublishTradeIn(req: Request, res: Response) {
  res.status(201).json({ data: await publishTradeIn(Number(req.params.id), req.body.price) });
}

export async function patchTradeIn(req: Request, res: Response) {
  res.json({ data: await updateTradeIn(Number(req.params.id), req.body, { keepCosts: res.locals.user!.role !== "admin" }) });
}

export async function postDismantleTradeIn(req: Request, res: Response) {
  res.json({ data: await dismantleTradeIn(Number(req.params.id), req.body.parts, res.locals.user!.id) });
}

export async function postTradeInPart(req: Request, res: Response) {
  res.json({ data: await useTradeInPart(Number(req.params.id), req.body, res.locals.user!.id) });
}
