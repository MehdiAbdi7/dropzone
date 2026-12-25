import { Router } from "express";
import { z } from "zod";
import { validate } from "../../middlewares/validate.js";
import { historyQuerySchema } from "../history/history.schema.js";
import { getDashboard, getDashboardOverview, getSalesDetailPage, getStatisticsPage } from "./stats.controller.js";

// Monté sous /admin, déjà protégé par requireAuth et requireRole("admin").
export const statsAdminRouter = Router();

statsAdminRouter.get("/stats", getDashboard);

// Les graphiques (20/11) : 1 (aujourd'hui, 30/11), 7 ou 30 jours, 7 par défaut. Admin seul (route absente de la table des droits).
const overviewQuerySchema = z.object({ days: z.enum(["1", "7", "30"]).default("7").transform(Number) });
statsAdminRouter.get("/stats/overview", validate({ query: overviewQuerySchema }), getDashboardOverview);

// La page Statistiques (16/12), qui a repris l'Historique : la même période et le même canal (un an au plus).
statsAdminRouter.get("/statistics", validate({ query: historyQuerySchema }), getStatisticsPage);

// Le détail des articles vendus, chargé à l'ouverture de l'export Excel (25/12).
statsAdminRouter.get("/statistics/sales", validate({ query: historyQuerySchema }), getSalesDetailPage);
