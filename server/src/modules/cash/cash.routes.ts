import { Router } from "express";
import { validate } from "../../middlewares/validate.js";
import { replayable } from "../offline/offline.middleware.js";
import { getToday, postClose, postOpen, postReopen } from "./cash.controller.js";
import { closeCashSchema, openCashSchema } from "./cash.schema.js";

// Monté sous /admin, déjà protégé.
export const cashAdminRouter = Router();
cashAdminRouter.get("/cash/today", getToday);
cashAdminRouter.post("/cash/open", replayable, validate({ body: openCashSchema }), postOpen);
cashAdminRouter.post("/cash/close", replayable, validate({ body: closeCashSchema }), postClose);
cashAdminRouter.post("/cash/reopen", postReopen);
