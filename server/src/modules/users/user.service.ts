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

// Une commande aboutie : remise au client ou encaissée.
const BOUGHT = ["delivered", "collected", "picked_up"] as const;

// Les commandes d'un client : celles de son compte, et celles passées sans compte (sur le site ou par téléphone) avec son
// numéro. Celles d'un autre compte qui a le même numéro restent à ce compte. Les 100 dernières ; les totaux les comptent toutes.
export async function listCustomerOrders(id: number) {
  const customer = await prisma.user.findFirst({ where: { id, role: "customer" }, select: { phone: true } });
  if (!customer) throw new AppError(404, "Client introuvable");
  const where: Prisma.OrderWhereInput = {
    OR: [{ userId: id }, ...(customer.phone ? [{ userId: null, phone: customer.phone }] : [])],
  };
  const [orders, bought] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 100,
      select: {
        id: true,
        number: true,
        userId: true,
        type: true,
        status: true,
        total: true,
        createdAt: true,
        items: { select: { name: true, quantity: true }, orderBy: { id: "asc" } },
      },
    }),
    prisma.order.aggregate({ where: { ...where, status: { in: [...BOUGHT] } }, _count: true, _sum: { total: true } }),
  ]);
  return {
    orders: orders.map(({ userId, ...order }) => ({ ...order, withoutAccount: userId === null })),
    bought: { count: bought._count, total: bought._sum.total ?? 0 },
  };
}
