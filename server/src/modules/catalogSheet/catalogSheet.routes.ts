import { Router } from "express";
import { getSheet } from "./catalogSheet.controller.js";

// Monté sous /admin. Ouverte à tout le personnel en consultation (access.ts), comme le Catalogue : les prix d'achat sont
// retirés de la réponse pour tout rôle autre que l'admin.
export const catalogSheetAdminRouter = Router();
catalogSheetAdminRouter.get("/catalog/sheet", getSheet);
