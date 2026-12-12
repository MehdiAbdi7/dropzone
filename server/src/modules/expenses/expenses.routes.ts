import { Router } from "express";
import { validate } from "../../middlewares/validate.js";
import { idParamsSchema } from "../../utils/idParams.js";
import { getCategories, getCharges, getExpenses, patchCategory, patchExpense, postCategory, postExpense, postTick, postVoid, removeCategory, removeExpense, removeExpenses } from "./expenses.controller.js";
import {
  chargesQuerySchema, createCategorySchema, createExpenseSchema, periodQuerySchema, tickChargeSchema, updateCategorySchema, updateExpenseSchema, voidExpenseSchema,
} from "./expenses.schema.js";

// Monté sous /admin. Aucune de ces routes n'est dans la table des droits (middlewares/access.ts) : elles sont donc pour
// l'admin seul, comme l'historique dont elles complètent le bénéfice.
export const expensesAdminRouter = Router();

expensesAdminRouter.get("/expense-categories", getCategories);
expensesAdminRouter.post("/expense-categories", validate({ body: createCategorySchema }), postCategory);
expensesAdminRouter.patch("/expense-categories/:id", validate({ params: idParamsSchema, body: updateCategorySchema }), patchCategory);

// `?force=1` : la catégorie part avec toutes ses dépenses.
expensesAdminRouter.delete("/expense-categories/:id", validate({ params: idParamsSchema }), removeCategory);

expensesAdminRouter.get("/expenses", validate({ query: periodQuerySchema }), getExpenses);
// Vider une période d'un coup : les mêmes dates que la liste.
expensesAdminRouter.delete("/expenses", validate({ query: periodQuerySchema }), removeExpenses);
expensesAdminRouter.get("/expenses/charges", validate({ query: chargesQuerySchema }), getCharges);
expensesAdminRouter.post("/expenses/charges/tick", validate({ body: tickChargeSchema }), postTick);
expensesAdminRouter.post("/expenses", validate({ body: createExpenseSchema }), postExpense);
expensesAdminRouter.patch("/expenses/:id", validate({ params: idParamsSchema, body: updateExpenseSchema }), patchExpense);
expensesAdminRouter.delete("/expenses/:id", validate({ params: idParamsSchema }), removeExpense);
expensesAdminRouter.post("/expenses/:id/void", validate({ params: idParamsSchema, body: voidExpenseSchema }), postVoid);
