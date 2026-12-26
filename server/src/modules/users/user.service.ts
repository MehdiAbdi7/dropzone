import bcrypt from "bcryptjs";
import { prisma } from "../../config/db.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import { normalizeText } from "../../utils/normalizeText.js";
import { numberFilters } from "../../utils/reference.js";
import { paginate, paginationMeta } from "../../utils/pagination.js";
import type { CustomerListQuery } from "./user.schema.js";

type Row = {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  addressWilaya: string | null;
  createdAt: Date;
  _count: { orders: number };
  withoutAccount: boolean;
  // Les numéros de ses commandes : un client qui ne donne que son numéro de commande se retrouve.
  references: string[];
};

const sortName = (row: Row) => `${row.lastName || row.firstName} ${row.firstName}`;
const byDate = (a: Row, b: Row) => a.createdAt.getTime() - b.createdAt.getTime() || a.id - b.id;
const CUSTOMER_ORDER: Record<CustomerListQuery["sort"], (a: Row, b: Row) => number> = {
  recent: (a, b) => byDate(b, a),
  oldest: byDate,
  name: (a, b) => sortName(a).localeCompare(sortName(b), "fr") || a.id - b.id,
  orders: (a, b) => b._count.orders - a._count.orders || byDate(b, a),
};

// Les clients (26/12, demande de Mehdi) : les comptes de la boutique, et ceux qui ont commandé sans compte (au Comptoir, par
// téléphone ou sur le site), un par numéro de téléphone. Un client sans compte a pour `id` l'opposé de sa dernière commande.
// Tout est lu puis rangé ici : la base ne sait pas réunir les deux, et un magasin en compte quelques milliers au plus.
export async function listCustomers(query: CustomerListQuery) {
  const [users, orders] = await prisma.$transaction([
    prisma.user.findMany({
      where: { role: "customer" },
      select: { id: true, firstName: true, lastName: true, email: true, phone: true, addressWilaya: true, createdAt: true },
    }),
    prisma.order.findMany({
      where: { OR: [{ userId: null }, { user: { role: "customer" } }] },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: { id: true, userId: true, fullName: true, phone: true, wilaya: true, createdAt: true, number: true, reference: true },
    }),
  ]);
  const accounts: Row[] = users.map((user) => ({ ...user, phone: user.phone ?? "", _count: { orders: 0 }, withoutAccount: false, references: [] }));
  const byId = new Map(accounts.map((row) => [row.id, row]));
  const byPhone = new Map<string, Row[]>();
  for (const row of accounts) if (row.phone) byPhone.set(row.phone, [...(byPhone.get(row.phone) ?? []), row]);
  const guests = new Map<string, Row>();
  // De la plus récente à la plus ancienne : le nom et la wilaya gardés sont les derniers donnés.
  for (const order of orders) {
    let owners = order.userId ? [byId.get(order.userId)!] : byPhone.get(order.phone);
    if (!owners) {
      const guest = guests.get(order.phone) ?? {
        id: -order.id,
        firstName: order.fullName,
        lastName: "",
        email: "",
        phone: order.phone,
        addressWilaya: null,
        createdAt: order.createdAt,
        _count: { orders: 0 },
        withoutAccount: true,
        references: [],
      };
      guests.set(order.phone, guest);
      guest.createdAt = order.createdAt;
      guest.addressWilaya ??= order.wilaya;
      owners = [guest];
    }
    for (const owner of owners) {
      owner._count.orders++;
      owner.references.push(order.reference, String(order.number));
    }
  }

  const wanted = query.q ? normalizeText(query.q) : null;
  const numbers = query.q ? numberFilters(query.q).map((filter) => String(Object.values(filter)[0])) : [];
  const found = [...accounts, ...guests.values()].filter(
    (row) =>
      !wanted ||
      normalizeText(`${row.firstName} ${row.lastName}`).includes(wanted) ||
      normalizeText(row.email).includes(wanted) ||
      row.phone.includes(query.q!.replace(/\s/g, "")) ||
      numbers.some((number) => row.references.includes(number)),
  );
  found.sort(CUSTOMER_ORDER[query.sort]);
  const { skip, take } = paginate(query.page, query.limit);
  return { users: found.slice(skip, skip + take), pagination: paginationMeta(query.page, query.limit, found.length) };
}

// Une commande aboutie : remise au client ou encaissée.
const BOUGHT = ["delivered", "collected", "picked_up"] as const;

// Les commandes d'un client : celles de son compte, et celles passées sans compte (sur le site ou par téléphone) avec son
// numéro. Celles d'un autre compte qui a le même numéro restent à ce compte. Les 100 dernières ; les totaux les comptent toutes.
export async function listCustomerOrders(id: number) {
  let where: Prisma.OrderWhereInput;
  if (id > 0) {
    const customer = await prisma.user.findFirst({ where: { id, role: "customer" }, select: { phone: true } });
    if (!customer) throw new AppError(404, "Client introuvable");
    where = { OR: [{ userId: id }, ...(customer.phone ? [{ userId: null, phone: customer.phone }] : [])] };
  } else {
    // Sans compte : toutes les commandes au numéro de celle qui le désigne.
    const order = await prisma.order.findFirst({ where: { id: -id, userId: null }, select: { phone: true } });
    if (!order) throw new AppError(404, "Client introuvable");
    where = { userId: null, phone: order.phone };
  }
  const [orders, bought] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 100,
      select: {
        id: true,
        number: true,
        reference: true,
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
