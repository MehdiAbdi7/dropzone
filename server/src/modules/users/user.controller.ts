import type { Request, Response } from "express";
import type { CustomerListQuery } from "./user.schema.js";
import { deleteCustomer, listCustomerOrders, listCustomers } from "./user.service.js";

export async function getCustomers(_req: Request, res: Response) {
  const { users, pagination } = await listCustomers(res.locals.query as CustomerListQuery);
  res.json({ data: users, pagination });
}

export async function getCustomerOrders(req: Request, res: Response) {
  res.json({ data: await listCustomerOrders(Number(req.params.id)) });
}

export async function removeCustomer(req: Request, res: Response) {
  res.json({ data: await deleteCustomer(Number(req.params.id), res.locals.user!.id) });
}
