import type { Request, Response } from "express";
import {
  getOnlineOrdersPaused,
  getReservationSettings,
  getStoreHours,
  getUnlimitedAdvance,
  removeDayHours,
  setDayHours,
  setOnlineOrdersPaused,
  setReservationSettings,
  setStoreHours,
} from "./store.service.js";
import { resumeCashDay } from "../cash/autoClose.js";

// Public : la boutique affiche un bandeau et bloque « Commander » quand les commandes sont en pause.
export async function getOnlineOrders(_req: Request, res: Response) {
  res.json({ data: { paused: await getOnlineOrdersPaused() } });
}

export async function putOnlineOrders(req: Request, res: Response) {
  res.json({ data: { paused: await setOnlineOrdersPaused(req.body.paused) } });
}

// Public : le formulaire de commande en a besoin pour proposer les créneaux de retrait.
export async function getHours(_req: Request, res: Response) {
  res.json({ data: await getStoreHours() });
}

export async function putHours(req: Request, res: Response) {
  const hours = await setStoreHours(req.body);
  await resumeCashDay();
  res.json({ data: hours });
}

// Public : le formulaire de commande propose la réservation illimitée si l'avance est réglée.
export async function getPublicReservation(_req: Request, res: Response) {
  res.json({ data: { unlimitedAdvance: await getUnlimitedAdvance() } });
}

export async function getAdminReservation(_req: Request, res: Response) {
  res.json({ data: await getReservationSettings() });
}

export async function putAdminReservation(req: Request, res: Response) {
  res.json({ data: await setReservationSettings(req.body) });
}

export async function putDayHours(req: Request, res: Response) {
  const hours = await setDayHours(req.body);
  await resumeCashDay();
  res.json({ data: hours });
}

export async function deleteDayHours(_req: Request, res: Response) {
  const hours = await removeDayHours((res.locals.query as { date: string }).date);
  await resumeCashDay();
  res.json({ data: hours });
}
