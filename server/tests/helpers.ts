import bcrypt from "bcryptjs";
import request from "supertest";
import app from "../src/app.js";
import { algiersClosingTime, hoursOn } from "../src/utils/algiersTime.js";
import { getStoreHours } from "../src/modules/store/store.service.js";
import { prisma } from "../src/config/db.js";
import type { Role } from "../src/generated/prisma/client.js";
import { drainSoldMediaPurges } from "../src/middlewares/purgeSoldMedia.js";

export const PASSWORD = "motdepasse123";

export const newUser = {
  firstName: "Sara",
  lastName: "Benali",
  email: "Sara@Mail.com",
  password: "unmotdepasse",
  phone: "0770 11 22 33",
};

// Le code à 6 chiffres du dernier email « envoyé » (le transport est un faux dans les tests).
export function lastCode(mails: { text: string }[]) {
  return /\b\d{6}\b/.exec(mails.at(-1)?.text ?? "")?.[0] ?? "";
}

// L'inscription complète, comme le fait le front : la demande, puis le code reçu par email.
export async function registerAccount(mails: () => { text: string }[], body: object = newUser) {
  const started = await request(app).post("/auth/register").send(body).expect(202);
  return request(app)
    .post("/auth/register/verify")
    .send({ registrationId: started.body.data.registrationId, code: lastCode(mails()) });
}

// Vide toutes les tables avant chaque test. RESTART IDENTITY remet aussi les
// séquences à leur départ : la première commande de chaque test porte le numéro 1001.
export async function resetDb() {
  // D'abord, la fin des suppressions de médias parties après la dernière réponse du test d'avant : sinon elles lisent les
  // tables pendant qu'on les vide et les deux se bloquent (« deadlock detected »).
  await drainSoldMediaPurges();
  await prisma.$executeRaw`TRUNCATE password_resets, pending_registrations, email_sends, order_items, orders, users, variant_gifts, product_images,
    product_variants, "_ProductCompatibleModels", "_VariantCompatibleModels", products, accessory_makers, series, brands, choices, device_models, categories, import_records,
    daily_counters, repair_daily_counters, store_day_hours, cash_days, cash_reopenings, money_movements, order_events, invoice_counters, part_categories, parts, part_movements, repairs, repair_parts, repair_events, media_orphans, expense_changes, expenses, expense_categories, pos_devices
    RESTART IDENTITY CASCADE`;
  // Les réglages du magasin ont une seule ligne (id = 1), créée par la migration : on remet ses
  // valeurs de départ au lieu de la supprimer.
  // Le code des prix d'achat aussi (27/11) : un code réglé par un test ne doit pas rester pour le suivant.
  await prisma.$executeRaw`UPDATE store_settings SET opening_time = '09:00', closing_time = '20:00', closed_days = '{}', week_hours = '{}', cost_pin_hash = NULL, cost_pin_offline_hash = NULL`;
  // Les réglages de la facture (lot 6) : une seule ligne aussi, remise à ses valeurs de départ.
  await prisma.$executeRaw`DELETE FROM invoice_settings`;
  await prisma.$executeRaw`INSERT INTO invoice_settings (id) VALUES (1)`;
  // Les listes fixes (Stockage, Couleurs…) viennent de la migration et restent ; les listes
  // personnalisées d'un test ne doivent pas fuiter dans le suivant.
  await prisma.$executeRaw`DELETE FROM choice_lists WHERE "group" IS NULL`;
}

// Une catégorie de pièces (21/11) : une pièce est toujours rangée dans l'une d'elles. Rend son numéro, la crée au besoin.
export async function partCategoryId(name = "Batterie") {
  const found = await prisma.partCategory.findFirst({ where: { name }, select: { id: true } });
  return found?.id ?? (await prisma.partCategory.create({ data: { name }, select: { id: true } })).id;
}

// Un petit catalogue : un iPhone vendu neuf et en reconditionné (dont une affaire
// et un appareil avec une limitation), un chargeur offert, une coque compatible, un brouillon.
export async function createCatalog() {
  const phones = await prisma.category.create({
    data: { name: "Smartphones", slug: "smartphones", kind: "phone" },
  });
  const accessories = await prisma.category.create({
    data: { name: "Accessoires", slug: "accessoires", kind: "accessory" },
  });
  const iphone = await prisma.deviceModel.create({
    data: { brand: "Apple", name: "iPhone 15 Pro Max", slug: "apple-iphone-15-pro-max", kind: "phone", releaseYear: 2023 },
  });
  const galaxy = await prisma.deviceModel.create({
    data: { brand: "Samsung", name: "Galaxy S24 Ultra", slug: "samsung-galaxy-s24-ultra", kind: "phone", releaseYear: 2024 },
  });
  // Les marques : iPhone (logo Apple) et Samsung dans Smartphones, Anker (sans logo de
  // bibliothèque) dans Accessoires. Seul le brouillon est Samsung.
  const iphoneBrand = await prisma.brand.create({
    data: { categoryId: phones.id, name: "iPhone", slug: "iphone", makerName: "Apple", logoUrl: "/brands/apple.svg" },
  });
  const samsungBrand = await prisma.brand.create({
    data: {
      categoryId: phones.id,
      name: "Samsung",
      slug: "samsung",
      makerName: "Samsung",
      logoUrl: "/brands/samsung.svg",
      position: 1,
    },
  });
  const ankerBrand = await prisma.brand.create({
    data: { categoryId: accessories.id, name: "Anker", slug: "anker" },
  });

  const charger = await prisma.product.create({
    data: {
      name: "Chargeur USB-C 20 W",
      slug: "chargeur-usb-c-20-w",
      description: "Charge rapide",
      categoryId: accessories.id,
      brandId: ankerBrand.id,
      status: "published",
      minPrice: 2500,
      newPrice: 2500,
      variants: { create: [{ reference: "CHG-20W", price: 2500, stock: 5 }] },
    },
  });
  const phoneCase = await prisma.product.create({
    data: {
      name: "Coque antichoc iPhone 15 Pro Max",
      slug: "coque-antichoc-iphone-15-pro-max",
      description: "Coins renforcés",
      categoryId: accessories.id,
      status: "published",
      minPrice: 1800,
      newPrice: 1800,
      compatibleModels: { connect: [{ id: iphone.id }] },
      variants: { create: [{ reference: "COQ-IP15PM", price: 1800, stock: 10 }] },
    },
  });
  const phone = await prisma.product.create({
    data: {
      name: "iPhone 15 Pro Max",
      slug: "iphone-15-pro-max",
      description: "Titane",
      categoryId: phones.id,
      deviceModelId: iphone.id,
      brandId: iphoneBrand.id,
      status: "published",
      minPrice: 150000,
      newPrice: 245000,
      variants: {
        create: [
          { reference: "IP-NEW-256", price: 245000, stock: 3, options: { Stockage: "256 Go" } },
          {
            reference: "IP-R-DEAL",
            price: 185000,
            stock: 1,
            condition: "refurbished",
            grade: 8,
            batteryHealth: 95,
            defects: ["Cache arrière fissuré"],
            // Une affaire avec un chargeur offert (le cadeau est ajouté plus bas).
            withBox: false,
          },
          {
            reference: "IP-R-WIFI",
            price: 150000,
            stock: 1,
            condition: "refurbished",
            grade: 9,
            batteryHealth: 91,
            limitations: ["Wi-Fi seulement (ne lit pas les cartes SIM)"],
            withBox: false,
          },
          {
            reference: "IP-R-SOLD",
            price: 120000,
            stock: 0,
            condition: "refurbished",
            grade: 9,
            batteryHealth: 90,
            withBox: false,
          },
        ],
      },
    },
  });
  const deal = await prisma.productVariant.findUniqueOrThrow({ where: { reference: "IP-R-DEAL" } });
  const chargerVariant = await prisma.productVariant.findUniqueOrThrow({ where: { reference: "CHG-20W" } });
  await prisma.variantGift.create({ data: { variantId: deal.id, giftVariantId: chargerVariant.id } });

  await prisma.product.create({
    data: {
      name: "Galaxy Z Flip6",
      slug: "galaxy-z-flip6",
      description: "Bientôt",
      categoryId: phones.id,
      // Son propre modèle : un produit au plus par modèle d'appareil (étape Couleur, 05/11).
      deviceModelId: (
        await prisma.deviceModel.create({
          data: { brand: "Samsung", name: "Galaxy Z Flip6", slug: "samsung-galaxy-z-flip6", kind: "phone", releaseYear: 2024 },
        })
      ).id,
      brandId: samsungBrand.id,
      status: "draft",
      newPrice: 175000,
      variants: { create: [{ reference: "ZFLIP6", price: 175000, stock: 2 }] },
    },
  });

  return {
    phones,
    accessories,
    iphone,
    galaxy,
    charger,
    phoneCase,
    phone,
    chargerVariant,
    iphoneBrand,
    samsungBrand,
    ankerBrand,
  };
}

export async function createUser(role: Role = "customer", email = `${role}@test.dz`) {
  return prisma.user.create({
    data: {
      firstName: "Amine",
      lastName: "Test",
      email,
      phone: "0555123456",
      role,
      passwordHash: await bcrypt.hash(PASSWORD, 4),
    },
  });
}

// Un « navigateur » Supertest qui garde le cookie de connexion entre les requêtes.
export async function loginAs(role: Role = "customer", email?: string) {
  const user = await createUser(role, email);
  const agent = request.agent(app);
  await agent.post("/auth/login").send({ email: user.email, password: PASSWORD }).expect(200);
  return { agent, user };
}

export const customer = {
  fullName: "Amine Test",
  phone: "0555 12 34 56",
  wilaya: "Alger",
  commune: "Kouba",
  address: "12 rue des Frères Bouadou",
  acceptTerms: true,
};

// L'aperçu puis la commande, comme le fait le front.
export async function previewThenOrder(
  items: { reference: string; quantity: number }[],
  extra: Record<string, unknown> = {},
  client: ReturnType<typeof request> | ReturnType<typeof request.agent> = request(app),
) {
  const preview = await request(app).post("/orders/preview").send({ items });
  const send = (body: Record<string, unknown>) =>
    client.post("/orders").send({ items, ...customer, cartHash: preview.body.data.cartHash, ...body });
  // Un jour et une heure : une réservation de deux jours d'avant le 20/12. On ne peut plus en créer, mais il en reste en
  // base : leur expiration et leur retrait doivent continuer de marcher.
  const { pickupDate, pickupTime, ...rest } = extra;
  return typeof pickupDate === "string" ? legacyReservation(() => send(rest), pickupDate, String(pickupTime)) : send(extra);
}

// Passe la commande avec la règle d'aujourd'hui, puis lui donne la forme d'une réservation de deux jours.
export async function legacyReservation(create: () => request.Test, pickupDate: string, pickupTime: string) {
  const where = { id: 1 };
  const before = await prisma.storeSettings.findUniqueOrThrow({ where, select: { reservationAdvance: true, baridiNumber: true } });
  await prisma.storeSettings.update({ where, data: { reservationAdvance: 1, baridiNumber: "test" } });
  const response = await create();
  await prisma.storeSettings.update({ where, data: before });
  if (response.status !== 201) return response;
  const hours = await getStoreHours(prisma);
  await prisma.order.update({
    where: { number: response.body.data.number },
    data: {
      reservationMode: "two_days",
      advanceAmount: null,
      pickupDate: new Date(`${pickupDate}T00:00:00Z`),
      pickupTime,
      reservedUntil: algiersClosingTime(pickupDate, hoursOn(hours, pickupDate)!.closingTime),
    },
  });
  Object.assign(response.body.data, { reservationMode: "two_days", advanceAmount: null, pickupDate, pickupTime });
  return response;
}
