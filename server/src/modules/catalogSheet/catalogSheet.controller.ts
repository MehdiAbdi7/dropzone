import type { Request, Response } from "express";
import { getCatalogSheet } from "./catalogSheet.service.js";

export async function getSheet(_req: Request, res: Response) {
  res.json({ data: await getCatalogSheet() });
}
