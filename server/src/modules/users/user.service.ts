import bcrypt from "bcryptjs";
import { prisma } from "../../config/db.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import { escapeLike } from "../../utils/escapeLike.js";
import { paginate, paginationMeta } from "../../utils/pagination.js";
import type { CustomerListQuery } from "./user.schema.js";

// L'`id` départage deux clients à égalité : sans lui, PostgreSQL ne garantit pas leur ordre et un client pourrait
// apparaître sur deux pages et un autre sur aucune.
const CUSTOMER_ORDER = {
  recent: [{ createdAt: "desc" }, { id: "desc" }],
  oldest: [{ createdAt: "asc" }, { id: "asc" }],
  name: [{ lastName: "asc" }, { firstName: "asc" }, { id: "asc" }],
  orders: [{ orders: { _count: "desc" } }, { createdAt: "desc" }, { id: "desc" }],
} as const satisfies Record<CustomerListQuery["sort"], Prisma.UserOrderByWithRelationInput[]>;

export async function listCustomers(query: CustomerListQuery) {
  const contains = query.q ? escapeLike(query.q) : undefined;
  const where: Prisma.UserWhereInput = {
    role: "customer",
    OR: contains
      ? [
          { email: { contains, mode: "insensitive" } },
          { lastName: { contains, mode: "insensitive" } },
          { phone: { contains } },
        ]
      : undefined,
  };
  const [total, users] = await prisma.$transaction([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: [...CUSTOMER_ORDER[query.sort]],
      ...paginate(query.page, query.limit),
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        addressWilaya: true,
        createdAt: true,
        _count: { select: { orders: true } },
      },
    }),
  ]);
  return { users, pagination: paginationMeta(query.page, query.limit, total) };
}

