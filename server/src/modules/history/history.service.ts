import { prisma } from "../../config/db.js";
import type { MovementKind, OrderType, PaymentMethod, Prisma } from "../../generated/prisma/client.js";
import { receivedDevice } from "../exchanges/received.js";
import { priceReduction } from "../orders/negotiation.js";
import { normalizeText } from "../../utils/normalizeText.js";
import { matchesRepairNumber, numberFilters } from "../../utils/reference.js";
import { orderProfit } from "../orders/orderMath.js";
import { repairProfit } from "../repairs/repairRules.js";
import type { HistoryQuery } from "./history.schema.js";
import { variantsOfReferences } from "../products/variantUnits.js";

// L'historique d'une période (15/11, lot 2), par onglet depuis le lot 4 (17/11). Deux dates à ne
// pas confondre :
//  - l'ARGENT compte à la date de chaque mouvement du journal (`business_date`) : une correction
//    compte le jour où elle est écrite, jamais dans le passé, et l'argent d'une livraison le jour
//    où il est arrivé (son encaissement), pas celui de la commande ;
//  - une VENTE (et son bénéfice) compte à la date de son premier paiement. Une réservation faite
//    le 12 et payée le 14 est une vente du 14.
// Quatre canaux : le magasin (`in_store`), les livraisons (`delivery`), les réservations (`pickup`) et,
// depuis le lot 5, les échanges (`exchange`). L'argent d'un échange est la DIFFÉRENCE (négative quand
// le magasin rend de l'argent) ; son bénéfice est celui des articles donnés, la reprise entrant en stock.
// Le paramètre `type` choisit l'onglet ; sans lui, c'est le Total. `channels` donne toujours ce que
// chaque canal rapporte sur la période, pour que le total se lise canal par canal.
// Le SQL est écrit à la main (GROUP BY, bool_or) : c'est lui qu'on explique en entretien.

const METHODS: PaymentMethod[] = ["cash", "baridimob", "ccp", "card", "transfer"];
const KINDS: MovementKind[] = ["sale", "pickup", "delivery", "exchange", "correction", "return_fee", "repair"];
// Un canal est un type de commande, ou « repair » depuis l'atelier (étape 3) : l'argent d'une réparation rendue,
// reconnu à son `repair_id`, qui n'est pas une commande.
type Channel = OrderType | "repair";
const CHANNELS: Channel[] = ["in_store", "delivery", "pickup", "exchange", "repair"];
const MAX_ORDERS = 500;

// Le net encaissé par moyen de paiement, dans l'ordre où ils sont apparus.
function paymentsOf(movements: { method: PaymentMethod; amount: number }[]) {
  const net = new Map<PaymentMethod, number>();
  for (const movement of movements) net.set(movement.method, (net.get(movement.method) ?? 0) + movement.amount);
  return [...net].filter(([, amount]) => amount !== 0).map(([method, amount]) => ({ method, amount }));
}
const HOUR = 60 * 60 * 1000;

const emptyBy = <K extends string>(keys: K[]) => Object.fromEntries(keys.map((key) => [key, 0])) as Record<K, number>;
const asDay = (iso: string) => new Date(`${iso}T00:00:00Z`);
const isoDay = (date: Date) => date.toISOString().slice(0, 10);

// Le canal d'un mouvement : le type de sa commande, recopié à l'écriture. Un mouvement plus ancien
// sans type se range d'après sa nature (une vente au magasin, un retrait, une livraison).
function channelOf(row: { order_type: OrderType | null; kind: MovementKind; is_repair: boolean }): Channel {
  if (row.is_repair) return "repair";
  if (row.order_type) return row.order_type;
  if (row.kind === "pickup") return "pickup";
  if (row.kind === "delivery") return "delivery";
  return "in_store";
}

type SaleRow = { order_id: number; type: OrderType; profit: bigint | null; discount: bigint; revenue: bigint };
// `returnFees` : ce que DropZone a payé pour des colis retournés (positif), déjà retranché de
// `collected` (le mouvement est négatif) et de `profit`.
// `revenue` (06/12) : le chiffre d'affaires des ventes, Σ prix accordé × quantité, frais de livraison exclus (comme le
// bénéfice) ; pour les réparations, ce que les clients ont payé.
const emptyChannel = () => ({ collected: 0, salesCount: 0, revenue: 0, profit: 0, unknownCostSales: 0, discount: 0, returnFees: 0 });

// La recherche d'une réparation rendue : son numéro (« R-061226-01 »), un morceau du nom ou du téléphone.
function matchesRepair(repair: { number: number; reference: string; fullName: string; phone: string }, q: string | undefined): boolean {
  if (!q) return true;
  return (
    matchesRepairNumber(repair, q) ||
    repair.phone.includes(q.replace(/\s/g, "")) ||
    normalizeText(repair.fullName).includes(normalizeText(q.trim()))
  );
}

export async function getHistory(query: HistoryQuery) {
  const { from, to } = query;
  const range = { gte: asDay(from), lte: asDay(to) };
  // L'onglet : sans `type`, tout passe.
  const inTab = (channel: Channel) => !query.type || channel === query.type;

  // 1. L'argent de la période, par moyen, par nature et par canal, puis jour par jour.
  const movements = await prisma.$queryRaw<
    { day: Date; method: PaymentMethod; kind: MovementKind; order_type: OrderType | null; is_repair: boolean; amount: bigint }[]
  >`
    SELECT business_date AS day, method, kind, order_type, (repair_id IS NOT NULL) AS is_repair, SUM(amount) AS amount
    FROM money_movements
    WHERE business_date BETWEEN ${from}::date AND ${to}::date
    GROUP BY business_date, method, kind, order_type, (repair_id IS NOT NULL)`;
  const byMethod = emptyBy(METHODS);
  const byKind = emptyBy(KINDS);
  const perDay = new Map<string, Record<PaymentMethod, number>>();
  // Les espèces du tiroir de chaque jour : tout sauf l'argent des livraisons (il n'entre jamais
  // dans la caisse du magasin), quel que soit l'onglet affiché.
  const drawerCash = new Map<string, number>();
  const channels = Object.fromEntries(CHANNELS.map((channel) => [channel, emptyChannel()])) as Record<Channel, ReturnType<typeof emptyChannel>>;
  for (const row of movements) {
    const amount = Number(row.amount);
    const channel = channelOf(row);
    const key = isoDay(row.day);
    channels[channel].collected += amount;
    if (row.kind === "return_fee") channels[channel].returnFees -= amount;
    if (channel !== "delivery" && row.method === "cash") {
      drawerCash.set(key, (drawerCash.get(key) ?? 0) + amount);
    }
    if (!inTab(channel)) continue;
    byMethod[row.method] += amount;
    byKind[row.kind] += amount;
    const methods = perDay.get(key) ?? emptyBy(METHODS);
    methods[row.method] += amount;
    perDay.set(key, methods);
  }

  // 2. Les ventes de la période : une commande qui existe encore, à la date de son premier
  // paiement. Son bénéfice est inconnu (NULL) dès qu'une ligne n'a pas de prix d'achat.
  // `discount` (lot 3) : Σ (prix catalogue − prix accordé) × quantité, lignes sans prix catalogue ignorées.
  const allSales = await prisma.$queryRaw<SaleRow[]>`
    WITH sales AS (
      SELECT order_id, MIN(business_date) AS sale_date
      FROM money_movements
      WHERE kind IN ('sale', 'pickup', 'delivery', 'exchange') AND order_id IS NOT NULL
      GROUP BY order_id
    )
    SELECT s.order_id, o.type,
           CASE WHEN bool_or(i.unit_cost IS NULL) THEN NULL
                ELSE SUM((i.unit_price - i.unit_cost) * i.quantity) END AS profit,
           SUM(CASE WHEN i.list_price IS NULL THEN 0 ELSE (i.list_price - i.unit_price) * i.quantity END) AS discount,
           SUM(i.unit_price * i.quantity) AS revenue
    FROM sales s
    JOIN orders o ON o.id = s.order_id
    JOIN order_items i ON i.order_id = o.id
    WHERE s.sale_date BETWEEN ${from}::date AND ${to}::date
      -- Un remplacement sous garantie (atelier, étape 6) compte dans sa fiche, jamais comme une vente.
      AND NOT EXISTS (SELECT 1 FROM repairs r WHERE r.replacement_order_id = o.id)
    GROUP BY s.order_id, o.type`;
  for (const sale of allSales) {
    const channel = channels[sale.type];
    channel.salesCount += 1;
    if (sale.profit === null) channel.unknownCostSales += 1;
    else channel.profit += Number(sale.profit);
    channel.discount += Number(sale.discount);
    channel.revenue += Number(sale.revenue);
  }
  // Les réparations rendues de la période (atelier, étape 3), à la date de leur Rendu : leur argent est dans les
  // mouvements ci-dessus, leur nombre et leur bénéfice (prix payé moins coût des pièces, figés au Rendu) viennent
  // de la fiche.
  const returned = await prisma.repair.findMany({
    where: { status: "returned", returnedOn: range },
    orderBy: [{ returnedOn: "desc" }, { id: "desc" }],
    select: {
      id: true,
      number: true,
      reference: true,
      fullName: true,
      phone: true,
      deviceName: true,
      underWarranty: true,
      returnedOn: true,
      paidAmount: true,
      partsCost: true,
      payMethod: true,
      replacementOrderId: true,
    },
  });
  const repairRows = returned.map((repair) => ({
    // Étape 6 : la fiche a été rendue par un remplacement (le montant peut être négatif : le magasin a rendu de l'argent).
    replacement: repair.replacementOrderId !== null,
    id: repair.id,
    number: repair.number,
    reference: repair.reference,
    fullName: repair.fullName,
    phone: repair.phone,
    deviceName: repair.deviceName,
    underWarranty: repair.underWarranty,
    returnedOn: isoDay(repair.returnedOn as Date),
    paidAmount: repair.paidAmount ?? 0,
    partsCost: repair.partsCost ?? 0,
    profit: repairProfit(repair.paidAmount ?? 0, repair.partsCost ?? 0),
    payMethod: repair.payMethod,
  }));
  channels.repair.salesCount = repairRows.length;
  channels.repair.profit = repairRows.reduce((sum, repair) => sum + repair.profit, 0);
  channels.repair.revenue = repairRows.reduce((sum, repair) => sum + repair.paidAmount, 0);

  // Démontage d'une reprise (14/12) : la perte se retranche du bénéfice des échanges, à sa date.
  const { _sum } = await prisma.tradeIn.aggregate({ where: { dismantledOn: range }, _sum: { dismantleLoss: true } });
  const dismantleLoss = _sum.dismantleLoss ?? 0;
  channels.exchange.profit -= dismantleLoss;

  // Un retour est une perte : les frais payés se retranchent du bénéfice de leur canal.
  for (const channel of CHANNELS) channels[channel].profit -= channels[channel].returnFees;
  const sales = allSales.filter((sale) => inTab(sale.type));
  const tabReturnFees = CHANNELS.filter(inTab).reduce((sum, channel) => sum + channels[channel].returnFees, 0);

  // 3. Les caisses de la période. L'écart se calcule sur le tiroir seul : l'argent d'une
  // livraison arrivé ce jour-là n'est pas dans le tiroir.
  const cashDays = await prisma.cashDay.findMany({ where: { date: range } });
  const days = [...new Set([...perDay.keys(), ...cashDays.map((day) => isoDay(day.date))])]
    .sort()
    .reverse()
    .map((date) => {
      const methods = perDay.get(date) ?? emptyBy(METHODS);
      const cash = cashDays.find((day) => isoDay(day.date) === date);
      return {
        date,
        collected: METHODS.reduce((sum, method) => sum + methods[method], 0),
        byMethod: methods,
        cashDay: cash
          ? {
              openingFloat: cash.openingFloat,
              countedCash: cash.countedCash,
              gap: cash.countedCash === null ? null : cash.countedCash - (cash.openingFloat + (drawerCash.get(date) ?? 0)),
              closed: cash.closedAt !== null,
            }
          : null,
      };
    });

  // 4. Les commandes créées dans la période, ou encaissées dans la période (une seule fois chacune).
  const cashedIds = (
    await prisma.moneyMovement.findMany({
      where: { businessDate: range, orderId: { not: null } },
      select: { orderId: true },
      distinct: ["orderId"],
    })
  ).map((row) => row.orderId as number);
  const filters: Prisma.OrderWhereInput[] = [{ OR: [{ businessDate: range }, { id: { in: cashedIds } }] }, { replacementOf: { is: null } }];
  if (query.type && query.type !== "repair") filters.push({ type: query.type });
  if (query.q) {
    filters.push({
      OR: [
        ...numberFilters(query.q),
        { phone: { contains: query.q.replace(/\s/g, "") } },
        { fullName: { contains: query.q, mode: "insensitive" as const } },
      ],
    });
  }
  // Sous l'onglet des réparations, la liste est celle des fiches rendues, pas des commandes.
  const found = query.type === "repair" ? [] : await prisma.order.findMany({
    where: { AND: filters },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    // La feuille imprimée demande tout (`full`) ; l'écran s'arrête à 500 et le dit.
    ...(query.full ? {} : { take: MAX_ORDERS + 1 }),
    include: {
      items: { select: { name: true, options: true, isGift: true, unitPrice: true, unitCost: true, listPrice: true, quantity: true, reference: true, condition: true } },
      tradeIns: { orderBy: { id: "asc" }, select: { price: true, color: true, sheet: true, received: true, deviceModel: { select: { brand: true, name: true } } } },
    },
  });
  const ordersTruncated = !query.full && found.length > MAX_ORDERS;
  const rows = query.full ? found : found.slice(0, MAX_ORDERS);
  const orderMovements = await prisma.moneyMovement.findMany({
    where: { orderId: { in: rows.map((order) => order.id) } },
    select: { orderId: true, amount: true, kind: true, businessDate: true, method: true, createdAt: true },
  });
  // L'IMEI (ou le numéro de série) et la batterie de chaque appareil vendu (16/12) : la liste des ventes les montre. Lus sur
  // la variante par sa référence, recopiée sur la ligne de commande ; une variante supprimée depuis n'en donne pas.
  const variantOf = await variantsOfReferences(prisma, rows.flatMap((order) => order.items.map((item) => item.reference)), (references) =>
    prisma.productVariant.findMany({ where: { reference: { in: references } }, select: { reference: true, serialNumber: true, batteryHealth: true } }),
  );
  const orders = rows.map((order) => {
    const own = orderMovements.filter((movement) => movement.orderId === order.id);
    const sales = own.filter((movement) => ["sale", "pickup", "delivery", "exchange"].includes(movement.kind));
    const saleDates = sales.map((movement) => isoDay(movement.businessDate)).sort();
    // L'instant du premier encaissement (16/12) : le graphique d'une journée range les ventes par heure, avec la même règle
    // que le tableau de bord.
    const saleAt = sales.map((movement) => movement.createdAt.toISOString()).sort()[0] ?? null;
    return {
      id: order.id,
      number: order.number,
      reference: order.reference,
      dailyNumber: order.dailyNumber,
      businessDate: isoDay(order.businessDate),
      type: order.type,
      status: order.status,
      fullName: order.fullName,
      phone: order.phone,
      total: order.total,
      // Les frais de livraison (23/12), compris dans `total` mais pas dans le chiffre d'affaires : la feuille les écrit à part.
      shippingFee: order.shippingFee,
      paid: own.reduce((sum, movement) => sum + movement.amount, 0),
      // Les moyens de paiement utilisés (06/12), une fois chacun : « Espèces + BaridiMob » pour un paiement en deux fois.
      methods: [...new Set(own.map((movement) => movement.method))],
      // Ce que chaque moyen a rapporté (06/12) : « avance BaridiMob 5 000 DA + espèces 95 000 DA ». Les corrections et les
      // remboursements s'y retranchent ; un moyen revenu à 0 n'apparaît pas.
      payments: paymentsOf(own),
      // Ce qui a été vendu (06/12) : la feuille imprimée et le PDF l'écrivent à la place du nom du client.
      products: order.items.map((item) => ({
        name: item.name,
        options: item.options,
        quantity: item.quantity,
        gift: item.isGift,
        // Le détail de l'appareil (16/12) : la référence, neuf ou occasion, l'IMEI et la batterie quand on les connaît.
        reference: item.reference,
        condition: item.condition,
        serialNumber: variantOf.get(item.reference)?.reference === item.reference ? variantOf.get(item.reference)!.serialNumber : null,
        batteryHealth: variantOf.get(item.reference)?.batteryHealth ?? null,
      })),
      // Où vit le client (16/12) : une livraison a une wilaya et une commune ; une vente au magasin, rien.
      wilaya: order.wilaya,
      commune: order.commune,
      // Ce que le client a rendu dans un échange, et le prix que le magasin lui en a donné (14/12).
      tradeIns: order.tradeIns.map((tradeIn) => ({ modelName: `${tradeIn.deviceModel.brand} ${tradeIn.deviceModel.name}`, price: tradeIn.price, received: receivedDevice(tradeIn) })),
      reservationMode: order.reservationMode,
      advanceAmount: order.advanceAmount,
      cashedOn: [...new Set(saleDates)],
      saleDate: saleDates[0] ?? null,
      saleAt,
      // Le bénéfice n'a de sens que pour une vente faite : une réservation n'en a pas encore.
      profit: saleDates.length > 0 ? orderProfit(order.items) : null,
      // La réduction accordée (lot 3) ; 0 sans prix catalogue connu (commande d'avant le lot 3).
      discount: priceReduction(order.items),
    };
  });

  // 5. Les modifications et suppressions de la période (jours d'Alger, UTC+1).
  const start = new Date(asDay(from).getTime() - HOUR);
  const end = new Date(asDay(to).getTime() + 24 * HOUR - HOUR);
  // Sous un onglet, seulement les traces de ce type de commande ; le Total les montre toutes (même
  // celles d'avant le lot 4 dont le type est inconnu).
  const events = await prisma.orderEvent.findMany({
    where: {
      createdAt: { gte: start, lt: end },
      ...(query.type === "repair" ? { repairNumber: { not: null } } : query.type ? { orderType: query.type } : {}),
    },
    orderBy: { id: "desc" },
  });
  const users = await prisma.user.findMany({
    where: { id: { in: events.map((event) => event.userId).filter((id): id is number => id !== null) } },
    select: { id: true, firstName: true, lastName: true },
  });
  const changes = events.map((event) => {
    const user = users.find((candidate) => candidate.id === event.userId);
    return {
      id: event.id,
      createdAt: event.createdAt,
      kind: event.kind,
      orderNumber: event.orderNumber,
      // Une réparation rendue supprimée (étape 3) : son numéro R-…, sans commande.
      repairNumber: event.repairNumber,
      // Le numéro tel qu'on le lit ; null pour une trace d'avant dont la commande a disparu.
      reference: event.reference,
      orderId: event.orderId,
      summary: event.summary,
      userName: user ? `${user.firstName} ${user.lastName}` : null,
    };
  });

  const known = sales.filter((sale) => sale.profit !== null);
  return {
    from,
    to,
    totals: {
      collected: METHODS.reduce((sum, method) => sum + byMethod[method], 0),
      byMethod,
      byKind,
      // Sous l'onglet Réparations, « ventes » = les réparations rendues (leur propre canal) ; ailleurs, les commandes.
      salesCount: query.type === "repair" ? channels.repair.salesCount : sales.length,
      revenue: sales.reduce((sum, sale) => sum + Number(sale.revenue), 0) + (inTab("repair") ? channels.repair.revenue : 0),
      profit: known.reduce((sum, sale) => sum + Number(sale.profit), 0) - tabReturnFees + (inTab("repair") ? channels.repair.profit : 0) - (inTab("exchange") ? dismantleLoss : 0),
      dismantleLoss: inTab("exchange") ? dismantleLoss : 0,
      returnFees: tabReturnFees,
      unknownCostSales: sales.length - known.length,
      // Les réductions accordées sur les ventes de la période (lot 3).
      discount: sales.reduce((sum, sale) => sum + Number(sale.discount), 0),
    },
    // Ce que chaque canal rapporte sur la période, quel que soit l'onglet choisi.
    channels,
    days,
    orders,
    ordersTruncated,
    // Les réparations rendues de la période (filtrées par `q`), sous leur onglet et sous le Total (23/12) : leur argent est
    // compté dans les deux.
    repairs: inTab("repair") ? repairRows.filter((repair) => matchesRepair(repair, query.q)) : [],
    changes,
  };
}
