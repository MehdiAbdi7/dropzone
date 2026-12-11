// La remise à zéro des commandes et de l'historique (demande de Mehdi : « quand je finis les tests,
// un script qui efface tout ça »). À lancer une fois les essais finis, avant la vraie mise en service.
// Utilisé par `npm run orders:reset`.
//
// Efface : les commandes et leurs articles, les mouvements d'argent (encaissements, frais de retour),
// les traces de modification, les journées de caisse et leurs réouvertures, les numéros du jour, et les fiches de
// réparation de l'atelier (06/12, demande de Mehdi : une réparation rendue gardait son montant dans le chiffre
// d'affaires de l'Historique après la remise à zéro).
// Ne touche pas : catalogue, pièces (leur journal garde la trace des remises en stock), comptes, listes, horaires.
// Rejouable : un deuxième passage ne change rien.
import { type Tx } from "../../config/db.js";
import { restockItems } from "../../modules/orders/reservations.js";
import { moveStock } from "../../modules/repairs/repairStock.js";

export type ResetReport = {
  orders: number;
  movements: number;
  events: number;
  cashDays: number;
  repairs: number;
  // Les appareils remis en stock (voir plus bas).
  restockedUnits: number;
  // Les pièces de l'atelier remises en stock.
  restockedParts: number;
};

// Ces trois états ont déjà rendu leurs articles au stock (annulée, retrait expiré, colis retourné).
// Toute autre commande, même vendue ou encaissée, a ses articles « sortis » : ce sont des essais, donc
// on les remet pour que la boutique retrouve son vrai stock. `keepStock` : ne rien remettre, si le
// stock a déjà été corrigé à la main entre-temps (sinon il serait compté deux fois).
const STOCK_ALREADY_BACK = ["cancelled", "expired", "returned"] as const;

export async function resetOrders(db: Tx, { keepStock }: { keepStock: boolean }): Promise<ResetReport> {
  let restockedUnits = 0;
  let restockedParts = 0;
  if (!keepStock) {
    const items = await db.orderItem.findMany({
      where: { order: { status: { notIn: [...STOCK_ALREADY_BACK] } } },
      select: { reference: true, quantity: true, productId: true },
    });
    await restockItems(db, items);
    restockedUnits = items.reduce((sum, item) => sum + item.quantity, 0);

    // Les pièces déjà sorties du stock par une réparation (`consumed`) y retournent, avec une ligne « retour atelier »
    // dans le journal de la pièce (moveStock), comme quand on retire une pièce d'une fiche. Par numéro de pièce
    // croissant : l'ordre des verrous de l'atelier (repairStock.ts).
    const used = await db.repairPart.findMany({
      where: { consumed: true },
      select: { partId: true, quantity: true, repair: { select: { id: true, reference: true } } },
      orderBy: [{ partId: "asc" }, { id: "asc" }],
    });
    for (const line of used) {
      await moveStock(db, { partId: line.partId, delta: line.quantity, repair: line.repair, userId: null });
      restockedParts += line.quantity;
    }
  }

  // Les fiches de réparation d'abord : leurs pièces et leurs étapes partent avec elles (CASCADE). Une fiche remplacée
  // sous garantie pointe vers sa commande ; effacée avant, elle ne bloque plus rien (avant, son montant payé, peut-être
  // négatif, faisait échouer la remise à zéro par son CHECK quand le lien vers la commande tombait).
  const repairs = await db.repair.deleteMany();
  // Les lignes d'une commande partent avec elle (CASCADE). Les autres tables ne pointent pas vers les
  // commandes par une clé étrangère : on les vide chacune.
  const orders = await db.order.deleteMany();
  const movements = await db.moneyMovement.deleteMany();
  const events = await db.orderEvent.deleteMany();
  const cashDays = await db.cashDay.deleteMany();
  await db.cashReopening.deleteMany();
  await db.dailyCounter.deleteMany();
  await db.repairDailyCounter.deleteMany();

  return {
    orders: orders.count,
    movements: movements.count,
    events: events.count,
    cashDays: cashDays.count,
    repairs: repairs.count,
    restockedUnits,
    restockedParts,
  };
}
