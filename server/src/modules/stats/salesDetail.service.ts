import { prisma } from "../../config/db.js";
import { placeInclude, placeOf, variantSheet } from "../catalogSheet/catalogSheet.service.js";
import { variantsOfReferences } from "../products/variantUnits.js";

// Le détail des articles vendus, pour l'Excel des ventes (25/12) : chaque ligne des commandes encaissées dans la période, avec
// la fiche de l'appareil. L'écran a déjà les commandes (client, date, paiement) et choisit lesquelles garder : il rattache ces
// lignes par `orderId`. Demandé à part, à l'ouverture de l'export : l'Historique de la page reste léger.
export async function getSalesDetail({ from, to }: { from: string; to: string }) {
  const range = { gte: new Date(`${from}T00:00:00Z`), lte: new Date(`${to}T00:00:00Z`) };
  const cashed = await prisma.moneyMovement.findMany({
    where: { businessDate: range, orderId: { not: null } },
    select: { orderId: true },
    distinct: ["orderId"],
  });
  const items = await prisma.orderItem.findMany({
    where: { orderId: { in: cashed.map((row) => row.orderId as number) } },
    orderBy: { id: "asc" },
    include: { product: { include: placeInclude } },
  });
  // La fiche se lit sur la variante, par la référence recopiée sur la ligne. Une variante supprimée depuis n'en a plus : il reste
  // ce que la vente a recopié (nom, options, état, garantie, `conditionReport`).
  const variantOf = await variantsOfReferences(prisma, items.map((item) => item.reference), (references) =>
    prisma.productVariant.findMany({ where: { reference: { in: references } } }),
  );
  const sheets = new Map([...variantOf].map(([reference, variant]) => [reference, variantSheet(variant)]));
  return items.map((item) => ({
    orderId: item.orderId,
    reference: item.reference,
    name: item.name,
    options: item.options,
    condition: item.condition,
    conditionReport: item.conditionReport,
    warrantyMonths: item.warrantyMonths,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    listPrice: item.listPrice,
    unitCost: item.unitCost,
    isGift: item.isGift,
    product: item.product ? { ...placeOf(item.product), specs: item.product.specs } : null,
    variant: sheets.get(item.reference) ?? null,
  }));
}
