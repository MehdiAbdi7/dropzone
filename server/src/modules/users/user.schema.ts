import { z } from "zod";
import { paginationQuery } from "../../utils/pagination.js";

// La liste des clients du back-office, en lecture seule.
export const customerListQuerySchema = z.object({
  q: z.string().trim().min(1).max(80).optional(),
  // Le tri (13/12) : les plus récents (défaut), les plus anciens, par nom de A à Z, ou ceux qui ont le plus de commandes.
  sort: z.enum(["recent", "oldest", "name", "orders"]).default("recent"),
  ...paginationQuery,
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type CustomerListQuery = z.infer<typeof customerListQuerySchema>;

// Négatif : un client sans compte (user.service.ts).
export const customerParamsSchema = z.object({ id: z.coerce.number().int() });
