import { z } from "zod";
import { prisma, type Tx } from "../../config/db.js";
import { AppError } from "../../utils/AppError.js";
import { algiersDate } from "../../utils/algiersTime.js";
import { catalogChanges, type CatalogChanges } from "./catalogChanges.js";

// Les ventes faites sans réseau (09/12). Un téléphone du personnel garde ses ventes dans sa mémoire, les numérote lui-même
// pendant la coupure et les envoie au retour du réseau, par les MÊMES routes que d'habitude (vente, échange, commande par
// téléphone, réparation) avec un bloc `offline` en plus. Le serveur rejoue donc ses propres règles (stock, caisse, prix) :
// rien n'est dupliqué dans le téléphone.

// Ce que le téléphone ajoute à l'opération :
//  - clientId : l'identifiant de l'opération, créé sur le téléphone. Un renvoi (le réseau a coupé pendant l'envoi) ne crée
//    jamais deux commandes ;
//  - device : le numéro du téléphone (H1, H2…), donné par POST /admin/devices la première fois qu'il a du réseau ;
//  - seq : le numéro de cette vente sur ce téléphone ce jour-là (1, 2, 3…) ;
//  - soldAt : l'heure réelle de la vente, pour qu'elle tombe dans la bonne journée de caisse.
// `device` et `seq` vont ensemble. Absents, c'est la PREMIÈRE tentative, faite en ligne : numéro normal du serveur, mais
// l'identifiant est gardé. Si la réponse se perd et que le téléphone renvoie la vente plus tard avec son numéro H, le
// serveur reconnaît l'identifiant et ne la crée pas une deuxième fois.
export const offlineSchema = z
  .object({
    clientId: z.uuid({ error: "Identifiant d'opération invalide" }),
    device: z.number().int().min(1).max(9999).optional(),
    seq: z.number().int().min(1).max(9999).optional(),
    soldAt: z.iso.datetime({ offset: true, error: "Heure de vente invalide" }),
  })
  .refine((block) => (block.device === undefined) === (block.seq === undefined), {
    error: "Le numéro du téléphone et celui de la vente vont ensemble",
  });

export type OfflineStamp = { clientId: string; soldAt: Date; device?: number; seq?: number };
type NumberedStamp = OfflineStamp & { device: number; seq: number };

// Vrai pour une opération faite sans réseau (elle porte un numéro H), faux pour la première tentative faite en ligne.
export const isNumbered = (offline?: OfflineStamp): offline is NumberedStamp =>
  offline !== undefined && offline.device !== undefined && offline.seq !== undefined;

// Une vente plus vieille que ça n'est plus rejouée toute seule : la journée de caisse de l'époque est loin.
const MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

// L'heure de la vente telle que le serveur l'accepte : jamais dans le futur (l'horloge d'un téléphone peut avancer).
export function acceptSoldAt(raw: string, serverNow: Date = new Date()): Date {
  const soldAt = new Date(raw);
  if (serverNow.getTime() - soldAt.getTime() > MAX_AGE_MS) {
    throw new AppError(400, "Cette saisie date de plus de 14 jours : elle ne peut pas être envoyée automatiquement");
  }
  return soldAt.getTime() > serverNow.getTime() ? serverNow : soldAt;
}

// Un geste sur ce qui existe déjà (étape, pièce, encaissement, caisse) : son identifiant et l'heure où il a été fait.
export const actionSchema = z.object({
  id: z.uuid({ error: "Identifiant d'opération invalide" }),
  at: z.iso.datetime({ offset: true, error: "Heure du geste invalide" }),
});

// Le numéro du jour d'une vente hors ligne : téléphone × 10 000 + numéro sur ce téléphone (20003 = 3e vente de H2). Les
// compteurs du serveur restent sous 10 000 par jour, donc les deux séries ne se croisent jamais ; la base écrit
// « 061226-H2-03 » à partir de ce nombre (migration `offline_sales`). Le compteur du serveur n'est pas touché.
export async function issueOfflineNumber(
  tx: Tx,
  offline: NumberedStamp,
  kind: "order" | "repair",
): Promise<{ dailyNumber: number; businessDate: Date }> {
  const device = await tx.posDevice.findUnique({ where: { id: offline.device }, select: { id: true } });
  if (!device) {
    throw new AppError(400, "Ce téléphone n'est pas enregistré : ouvrez le back-office une fois avec du réseau");
  }
  const dailyNumber = offline.device * 10_000 + offline.seq;
  const businessDate = new Date(`${algiersDate(offline.soldAt)}T00:00:00Z`);
  // Le même numéro déjà pris ce jour-là par une autre opération du même genre (les commandes et les réparations ont chacune
  // leur série) : on refuse plutôt que d'avoir deux fois le même.
  const where = { businessDate, dailyNumber };
  const taken =
    kind === "order"
      ? await tx.order.findFirst({ where, select: { id: true } })
      : await tx.repair.findFirst({ where, select: { id: true } });
  if (taken) {
    throw new AppError(409, "Ce numéro de vente hors ligne existe déjà : vérifiez la liste avant de renvoyer");
  }
  return { dailyNumber, businessDate };
}

// Ce qu'une opération écrit en plus sur la commande ou la fiche : son identifiant (pour reconnaître un renvoi) et, pour une
// vente faite sans réseau, l'heure de la saisie et celle où le serveur l'a reçue. Rien pour une commande sans bloc.
export function offlineColumns(offline?: OfflineStamp) {
  if (!offline) return {};
  if (!isNumbered(offline)) return { clientId: offline.clientId };
  return { clientId: offline.clientId, createdAt: offline.soldAt, offlineSyncedAt: new Date() };
}

// Le numéro d'un nouveau téléphone.
export async function registerDevice(userId: number): Promise<{ number: number }> {
  const device = await prisma.posDevice.create({ data: { userId }, select: { id: true } });
  return { number: device.id };
}

// Les versions du hors ligne (13/12) : pour chaque zone (catalog, orders, repairs, data), le numéro de la dernière écriture
// notée par les déclencheurs de la base dans `data_changes`. Le téléphone garde les numéros de son dernier téléchargement
// complet et ne refait que les zones dont le numéro a changé. 0 : rien d'écrit dans cette zone.
export const OFFLINE_AREAS = ["catalog", "orders", "repairs", "data"] as const;
export type OfflineVersions = Record<(typeof OFFLINE_AREAS)[number], number>;

// Combien il y a de chaque chose aujourd'hui (30/12) : le téléphone en tire le poids à télécharger, qui grandit donc avec le
// magasin. `photos` : les fichiers Cloudinary différents que montrent les écrans du back-office.
export async function offlineCounts() {
  const [products, orders, openOrders, repairs, photos] = await Promise.all([
    prisma.product.count(),
    prisma.order.count(),
    prisma.order.count({ where: { status: { in: ["pending", "confirmed", "shipped", "delivered", "reserved"] } } }),
    prisma.repair.count(),
    prisma.$queryRaw<{ count: number }[]>`SELECT count(*)::int AS count FROM (
      SELECT url FROM product_images UNION SELECT url FROM model_color_photos UNION SELECT url FROM stage_slots
      UNION SELECT url FROM variant_media WHERE kind = 'photo' UNION SELECT cover_url FROM series
      UNION SELECT logo_url FROM brands UNION SELECT photo_url FROM brands UNION SELECT logo_url FROM accessory_makers
    ) AS shown WHERE url LIKE 'https://res.cloudinary.com/%'`,
  ]);
  return { products, orders, openOrders, repairs, photos: photos[0]?.count ?? 0 };
}

const KEEP_DAYS = 14;

export async function offlineVersions(now: Date = new Date(), since?: number): Promise<OfflineVersions & { changes?: CatalogChanges | null }> {
  // Le journal ne grossit pas sans fin : on efface l'ancien, SAUF la dernière ligne de chaque zone (le numéro d'une zone
  // ne doit jamais redescendre, sinon un téléphone pourrait croire qu'il est à jour).
  await prisma.$executeRaw`DELETE FROM data_changes
    WHERE created_at < ${new Date(now.getTime() - KEEP_DAYS * 86_400_000)}
      AND id NOT IN (SELECT max(id) FROM data_changes GROUP BY area)`;
  const rows = await prisma.dataChange.groupBy({ by: ["area"], _max: { id: true } });
  const versions = Object.fromEntries(OFFLINE_AREAS.map((area) => [area, 0])) as OfflineVersions;
  for (const row of rows) {
    if (row.area in versions) versions[row.area as keyof OfflineVersions] = row._max.id ?? 0;
  }
  return since === undefined ? versions : { ...versions, changes: await catalogChanges(since) };
}
