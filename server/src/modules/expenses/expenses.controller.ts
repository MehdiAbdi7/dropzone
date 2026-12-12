import type { Request, Response } from "express";
import {
  createCategory, createExpense, deleteCategory, deleteExpense, deleteExpensesBetween, listCategories, listCharges, listExpenses, tickCharge, updateCategory, updateExpense, voidExpense,
} from "./expenses.service.js";

const userId = (res: Response): number => res.locals.user!.id;

export async function getCategories(_req: Request, res: Response) {
  res.json({ data: await listCategories() });
}
export async function postCategory(req: Request, res: Response) {
  res.status(201).json({ data: await createCategory(req.body) });
}
export async function patchCategory(req: Request, res: Response) {
  res.json({ data: await updateCategory(Number(req.params.id), req.body) });
}
export async function removeCategory(req: Request, res: Response) {
  res.json({ data: await deleteCategory(Number(req.params.id), req.query.force === "1") });
}
export async function removeExpense(req: Request, res: Response) {
  res.json({ data: await deleteExpense(Number(req.params.id)) });
}
export async function getExpenses(_req: Request, res: Response) {
  const { from, to } = res.locals.query as { from: string; to: string };
  res.json({ data: await listExpenses(from, to) });
}
export async function removeExpenses(_req: Request, res: Response) {
  const { from, to } = res.locals.query as { from: string; to: string };
  res.json({ data: await deleteExpensesBetween(from, to) });
}
export async function getCharges(_req: Request, res: Response) {
  res.json({ data: await listCharges((res.locals.query as { period: string }).period) });
}
export async function postExpense(req: Request, res: Response) {
  res.status(201).json({ data: await createExpense(req.body, userId(res)) });
}
export async function patchExpense(req: Request, res: Response) {
  res.json({ data: await updateExpense(Number(req.params.id), req.body, userId(res)) });
}
export async function postVoid(req: Request, res: Response) {
  res.json({ data: await voidExpense(Number(req.params.id), req.body.reason, userId(res)) });
}
export async function postTick(req: Request, res: Response) {
  res.status(201).json({ data: await tickCharge(req.body.categoryId, req.body.period, req.body.amount, userId(res)) });
}
