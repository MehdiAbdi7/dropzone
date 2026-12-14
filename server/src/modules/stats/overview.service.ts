import { prisma } from "../../config/db.js";
import { Prisma } from "../../generated/prisma/client.js";
import { addDays, algiersDate } from "../../utils/algiersTime.js";
import { validSales } from "./validSales.js";

// L'aperçu du tableau de bord (20/11) : de quoi dessiner les graphiques. Écrit en SQL comme getStats : GROUP BY et SUM
// sont plus lisibles ici. Les jours sont ceux d'Alger : `algiersDate(now)` donne aujourd'hui, passé en paramètre.
// 1 = aujourd'hui seulement (30/11, demande de Mehdi : le tableau de bord n'avait que 7 et 30 jours).
export type OverviewDays = 1 | 7 | 30;
export const CHANNELS = ["in_store", "delivery", "pickup", "exchange"] as const;
const RECENT_LIMIT = 8;

type Totals = { sales: number; orders: number; profit: number; collected: number };

// Le détail par heure d'Alger pour « aujourd'hui » (30/11, demande de Mehdi : le journalier se lit par heures).
// L'instant d'une vente : celui de son premier encaissement (comme `validSales` pour le jour), sinon la création de la commande.
// Les dates sont stockées en UTC sans fuseau : on les déclare UTC, puis on les ramène à l'heure d'Alger (UTC+1).
const hourOf = (instant: Prisma.Sql) => Prisma.sql`EXTRACT(HOUR FROM ((${instant} AT TIME ZONE 'UTC') AT TIME ZONE 'Africa/Algiers'))::int`;
// Les pertes de démontage d'une période, par jour (14/12) : elles se retranchent du bénéfice.
const lossesByDay = (from: string, to: string) => prisma.$queryRaw<{ day: string; hour: number; loss: bigint }[]>`
  SELECT dismantled_on::text AS day, ${hourOf(Prisma.sql`dismantled_at`)} AS hour, SUM(dismantle_loss) AS loss
  FROM trade_ins
  WHERE dismantled_on BETWEEN ${from}::date AND ${to}::date
  GROUP BY 1, 2`;

const saleInstants = (today: string) => Prisma.sql`
  SELECT s.id, s.total,
         COALESCE((SELECT MIN(m.created_at) FROM money_movements m
                    WHERE m.order_id = s.id AND m.kind IN ('sale', 'pickup', 'delivery', 'exchange')), o.created_at) AS sale_at
  FROM (${validSales}) s
  JOIN orders o ON o.id = s.id
  WHERE s.sale_date = ${today}::date`;

async function getHourly(today: string) {
  const [salesRows, profitRows, collectedRows] = await Promise.all([
    prisma.$queryRaw<{ hour: number; sales: bigint; orders: bigint }[]>`
      SELECT ${hourOf(Prisma.sql`x.sale_at`)} AS hour, SUM(x.total) AS sales, COUNT(*) AS orders
      FROM (${saleInstants(today)}) x
      GROUP BY 1`,
    // Même règle que le bénéfice par jour : une commande dont un prix d'achat manque n'a pas de bénéfice connu.
    prisma.$queryRaw<{ hour: number; profit: bigint }[]>`
      SELECT p.hour, COALESCE(SUM(p.profit) FILTER (WHERE NOT p.unknown), 0) AS profit
      FROM (
        SELECT x.id, ${hourOf(Prisma.sql`x.sale_at`)} AS hour,
               SUM((i.unit_price - COALESCE(i.unit_cost, 0)) * i.quantity) AS profit,
               BOOL_OR(i.unit_cost IS NULL) AS unknown
        FROM (${saleInstants(today)}) x
        JOIN order_items i ON i.order_id = x.id
        GROUP BY x.id, x.sale_at
      ) p
      GROUP BY p.hour`,
    prisma.$queryRaw<{ hour: number; collected: bigint }[]>`
      SELECT ${hourOf(Prisma.sql`created_at`)} AS hour, SUM(amount) AS collected
      FROM money_movements
      WHERE business_date = ${today}::date
      GROUP BY 1`,
  ]);
  const byHour = Array.from({ length: 24 }, (_, hour) => ({ date: today, hour, sales: 0, orders: 0, profit: 0, collected: 0 }));
  for (const row of salesRows) Object.assign(byHour[row.hour], { sales: Number(row.sales), orders: Number(row.orders) });
  for (const row of profitRows) Object.assign(byHour[row.hour], { profit: Number(row.profit) });
  for (const row of await lossesByDay(today, today)) byHour[row.hour].profit -= Number(row.loss);
  for (const row of collectedRows) Object.assign(byHour[row.hour], { collected: Number(row.collected) });
  return byHour;
}

export async function getOverview(days: OverviewDays, now: Date = new Date()) {
  const today = algiersDate(now);
  // 30 = le mois en cours (10/12, demande de Mehdi) : du 1er à son dernier jour, les jours à venir à zéro.
  const from = days === 30 ? `${today.slice(0, 7)}-01` : addDays(today, -(days - 1));
  // Le jour 0 du mois suivant est le dernier de celui-ci (28, 30 ou 31).
  const length = days === 30 ? new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0)).getUTCDate() : days;

  const [salesRows, profitRows, collectedRows, channelRows, recentRows] = await Promise.all([
    // Ventes et nombre de commandes, par jour de vente.
    prisma.$queryRaw<{ day: string; sales: bigint; orders: bigint }[]>`
      SELECT s.sale_date::text AS day, SUM(s.total) AS sales, COUNT(*) AS orders
      FROM (${validSales}) s
      WHERE s.sale_date BETWEEN ${from}::date AND ${today}::date
      GROUP BY s.sale_date`,
    // Le bénéfice d'une commande : (prix accordé − prix d'achat copié à la vente) × quantité, cadeaux compris (leur
    // coût est réel). Une commande dont UN prix d'achat manque n'a pas de bénéfice connu : on ne l'invente pas, elle
    // est comptée à part (`unknown`), comme orderProfit.
    prisma.$queryRaw<{ day: string; profit: bigint; unknown: bigint }[]>`
      SELECT p.day,
             COALESCE(SUM(p.profit) FILTER (WHERE NOT p.unknown), 0) AS profit,
             COUNT(*) FILTER (WHERE p.unknown) AS unknown
      FROM (
        SELECT s.id, s.sale_date::text AS day,
               SUM((i.unit_price - COALESCE(i.unit_cost, 0)) * i.quantity) AS profit,
               BOOL_OR(i.unit_cost IS NULL) AS unknown
        FROM (${validSales}) s
        JOIN order_items i ON i.order_id = s.id
        WHERE s.sale_date BETWEEN ${from}::date AND ${today}::date
        GROUP BY s.id, s.sale_date
      ) p
      GROUP BY p.day`,
    // L'argent réel du journal, tous mouvements : ventes, corrections, frais de retour, réparations.
    prisma.$queryRaw<{ day: string; collected: bigint }[]>`
      SELECT business_date::text AS day, SUM(amount) AS collected
      FROM money_movements
      WHERE business_date BETWEEN ${from}::date AND ${today}::date
      GROUP BY business_date`,
    // La répartition par canal de la période.
    prisma.$queryRaw<{ type: string; total: bigint; count: bigint }[]>`
      SELECT s.type, SUM(s.total) AS total, COUNT(*) AS count
      FROM (${validSales}) s
      WHERE s.sale_date BETWEEN ${from}::date AND ${today}::date
      GROUP BY s.type`,
    // Les derniers produits vendus, quelle que soit la période : les plus récents d'abord, sans les cadeaux.
    prisma.$queryRaw<
      { order_id: number; daily_number: number; reference: string; type: string; sold_on: string; name: string; options: unknown; quantity: number; unit_price: number; image: string | null }[]
    >`
      SELECT s.id AS order_id, o.daily_number, o.reference, s.type, s.sale_date::text AS sold_on,
             i.name, i.options, i.quantity, i.unit_price,
             (SELECT pi.url FROM product_images pi WHERE pi.product_id = i.product_id ORDER BY pi.position LIMIT 1) AS image
      FROM (${validSales}) s
      JOIN orders o ON o.id = s.id
      JOIN order_items i ON i.order_id = s.id
      WHERE NOT i.is_gift
      ORDER BY s.sale_date DESC, i.id DESC
      LIMIT ${RECENT_LIMIT}`,
  ]);

  // Un point par jour, même sans vente : un graphique n'a pas de trou. PostgreSQL rend SUM et COUNT en bigint, que
  // JSON ne sait pas écrire : Number().
  const byDay = new Map<string, Totals>();
  for (let offset = 0; offset < length; offset += 1) {
    byDay.set(addDays(from, offset), { sales: 0, orders: 0, profit: 0, collected: 0 });
  }
  for (const row of salesRows) Object.assign(byDay.get(row.day) ?? {}, { sales: Number(row.sales), orders: Number(row.orders) });
  for (const row of profitRows) Object.assign(byDay.get(row.day) ?? {}, { profit: Number(row.profit) });
  for (const row of await lossesByDay(from, today)) {
    const day = byDay.get(row.day);
    if (day) day.profit -= Number(row.loss);
  }
  for (const row of collectedRows) Object.assign(byDay.get(row.day) ?? {}, { collected: Number(row.collected) });

  // Aujourd'hui seulement : un point par HEURE (24), au lieu d'un seul point pour la journée.
  const series = days === 1 ? await getHourly(today) : [...byDay].map(([date, totals]) => ({ date, ...totals }));

  return {
    series,
    // Toujours les quatre canaux, dans le même ordre : l'anneau ne change pas de couleurs d'un jour à l'autre.
    channels: CHANNELS.map((type) => {
      const row = channelRows.find((candidate) => candidate.type === type);
      return { type, total: Number(row?.total ?? 0), count: Number(row?.count ?? 0) };
    }),
    // Les ventes de la période dont le bénéfice n'est pas connu (un prix d'achat manque).
    profitUnknown: profitRows.reduce((sum, row) => sum + Number(row.unknown), 0),
    recent: recentRows.map((row) => ({
      orderId: row.order_id,
      dailyNumber: row.daily_number,
      reference: row.reference,
      type: row.type,
      soldOn: row.sold_on,
      name: row.name,
      options: row.options,
      quantity: row.quantity,
      unitPrice: row.unit_price,
      image: row.image,
    })),
  };
}
