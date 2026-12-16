import type { Request, Response } from "express";
import { algiersDate } from "../../utils/algiersTime.js";
import type { HistoryQuery } from "./history.schema.js";
import { getHistory as readHistory } from "./history.service.js";

export async function getHistory(_req: Request, res: Response) {
  res.json({ data: await readHistory(res.locals.query as HistoryQuery) });
}

// Les ventes du jour faites au magasin (16/12), pour le compte Magasin : de quoi rouvrir un ticket, sans chiffre
// d'affaires, sans autre date, sans les livraisons.
export async function getTodaySales(_req: Request, res: Response) {
  const date = algiersDate(new Date());
  const { orders, repairs } = await readHistory({ from: date, to: date, full: "true" });
  res.json({ data: { date, orders: orders.filter((order) => order.type !== "delivery"), repairs } });
}
