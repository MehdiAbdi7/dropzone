import type { Request, Response } from "express";
import { getOverview, type OverviewDays } from "./overview.service.js";
import { getSalesDetail } from "./salesDetail.service.js";
import { getStatistics } from "./statistics.service.js";
import { getStats } from "./stats.service.js";

export async function getDashboard(_req: Request, res: Response) {
  res.json({ data: await getStats() });
}

// Les graphiques du tableau de bord (20/11) : `days` est déjà validé (1, 7 ou 30).
export async function getDashboardOverview(_req: Request, res: Response) {
  const { days } = res.locals.query as { days: OverviewDays };
  res.json({ data: await getOverview(days) });
}

// Les articles vendus et leur fiche, pour l'Excel (25/12).
export async function getSalesDetailPage(_req: Request, res: Response) {
  const { from, to } = res.locals.query as { from: string; to: string };
  res.json({ data: await getSalesDetail({ from, to }) });
}

export async function getStatisticsPage(_req: Request, res: Response) {
  const { from, to, type } = res.locals.query as { from: string; to: string; type?: string };
  res.json({ data: await getStatistics({ from, to, type }) });
}
