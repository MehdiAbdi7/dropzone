import { prisma } from "../../config/db.js";
import { validSales } from "./validSales.js";

// La page Statistiques (16/12, demande du patron) : ce qui se vend. Les montants par activité viennent de l'Historique ;
// ici, seulement ce qu'il ne donne pas. Les lignes sont rendues au niveau le plus fin, l'écran les regroupe par catégorie,
// marque, série ou modèle. L'admin seul y accède (route absente de la table des droits), d'où le bénéfice dans la réponse.
type LineRow = {
  category: string | null;
  brand: string | null;
  series: string | null;
  model: string | null;
  name: string;
  options: Record<string, string> | null;
  condition: "new" | "refurbished";
  units: bigint;
  revenue: bigint;
  profit: bigint;
  unknownCostUnits: bigint;
  orderIds: number[];
};

// Les états d'une commande en ligne qui n'a pas (encore) rapporté.
const PENDING = ["pending", "confirmed", "shipped", "delivered", "reserved"];
const LOST = ["returned", "expired"];

// `type` : l'onglet de canal de la page. « repair » ne garde aucune ligne (une réparation ne vend pas d'article).
export async function getStatistics({ from, to, type }: { from: string; to: string; type?: string }) {
  const channel = type ?? null;
  // Des jours sans heure, comme `business_date`.
  const range = { gte: new Date(`${from}T00:00:00Z`), lte: new Date(`${to}T00:00:00Z`) };
  const [lines, statuses, repairsReceived, tradeIns] = await Promise.all([
    // LEFT JOIN : un produit supprimé du catalogue garde ses ventes, sous le nom recopié sur la ligne.
    // SUM ignore les NULL : le bénéfice ne porte que sur les lignes dont le prix d'achat est connu.
    prisma.$queryRaw<LineRow[]>`
      SELECT c.name AS category, b.name AS brand, se.name AS series, dm.name AS model, i.name, i.options, i.condition::text AS condition,
             SUM(i.quantity) AS units,
             SUM(i.unit_price * i.quantity) AS revenue,
             COALESCE(SUM((i.unit_price - i.unit_cost) * i.quantity), 0) AS profit,
             COALESCE(SUM(i.quantity) FILTER (WHERE i.unit_cost IS NULL), 0) AS "unknownCostUnits",
             array_agg(DISTINCT s.id) AS "orderIds"
      FROM (${validSales}) s
      JOIN order_items i ON i.order_id = s.id
      LEFT JOIN products p ON p.id = i.product_id
      LEFT JOIN categories c ON c.id = p.category_id
      LEFT JOIN brands b ON b.id = p.brand_id
      LEFT JOIN device_models dm ON dm.id = p.device_model_id
      LEFT JOIN series se ON se.id = dm.series_id
      WHERE s.sale_date BETWEEN ${from}::date AND ${to}::date AND NOT i.is_gift
        AND (${channel}::text IS NULL OR s.type = ${channel})
      GROUP BY c.name, b.name, se.name, dm.name, i.name, i.options, i.condition`,
    prisma.order.groupBy({
      by: ["type", "status"],
      where: { businessDate: range, type: { in: ["delivery", "pickup"] } },
      _count: { _all: true },
    }),
    prisma.repair.count({ where: { businessDate: range } }),
    // Les téléphones repris dans les échanges vendus sur la période.
    prisma.$queryRaw<{ count: bigint; total: bigint }[]>`
      SELECT COUNT(*) AS count, COALESCE(SUM(t.price), 0) AS total
      FROM (${validSales}) s
      JOIN trade_ins t ON t.order_id = s.id
      WHERE s.sale_date BETWEEN ${from}::date AND ${to}::date
        AND (${channel}::text IS NULL OR s.type = ${channel})`,
  ]);

  const count = (type: "delivery" | "pickup", wanted: string[]) =>
    statuses.filter((row) => row.type === type && wanted.includes(row.status)).reduce((sum, row) => sum + row._count._all, 0);
  const unfinished = (type: "delivery" | "pickup") => ({
    pending: count(type, PENDING),
    cancelled: count(type, ["cancelled"]),
    lost: count(type, LOST),
  });

  return {
    lines: lines.map((line) => ({
      ...line,
      // PostgreSQL rend SUM en bigint, que JSON ne sait pas écrire.
      units: Number(line.units),
      revenue: Number(line.revenue),
      profit: Number(line.profit),
      unknownCostUnits: Number(line.unknownCostUnits),
    })),
    // Étape par étape, comme les colonnes de la page Commandes : une commande à confirmer n'est pas « en route » (30/12).
    delivery: {
      ...unfinished("delivery"),
      toConfirm: count("delivery", ["pending"]),
      preparing: count("delivery", ["confirmed"]),
      shipped: count("delivery", ["shipped"]),
      delivered: count("delivery", ["delivered"]),
    },
    pickup: unfinished("pickup"),
    repairsReceived,
    tradeIns: { count: Number(tradeIns[0]?.count ?? 0), total: Number(tradeIns[0]?.total ?? 0) },
  };
}
