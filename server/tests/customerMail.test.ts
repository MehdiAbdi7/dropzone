import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../src/config/db.js";
import { buildMime, sendMail, type Mail } from "../src/config/mail.js";
import { PER_ADDRESS_PER_DAY, sendRepairMail } from "../src/modules/customerMail/customerMail.js";
import { orderMail, repairMail } from "../src/modules/customerMail/templates.js";
import { createCatalog, previewThenOrder, resetDb } from "./helpers.js";
import { adminAgent, device, makeRepair, setStatusOk } from "./repairHelpers.js";

vi.mock("../src/config/mail.js", async (original) => ({ ...(await original<typeof import("../src/config/mail.js")>()), sendMail: vi.fn() }));
const sent = vi.mocked(sendMail);
const mails = () => sent.mock.calls.map(([mail]) => mail as Mail);

const order = { email: "a@test.dz", fullName: "Amine <b>", phone: "0555123456", reference: "291226-01", items: [{ name: "iPhone 13", quantity: 1, unitPrice: 90_000, isGift: false }], shippingFee: 600, total: 90_600, delivery: { wilaya: "Alger", commune: "Kouba", address: "12 rue des Frères" } };

beforeEach(async () => {
  await resetDb();
  await prisma.emailSend.deleteMany();
  sent.mockReset();
});
afterAll(() => prisma.$disconnect());

describe("les textes", () => {
  it("met le téléphone après le # du lien de suivi, et échappe ce que le client a saisi", () => {
    const mail = orderMail("https://site.dz/", order);
    expect(mail.text).toContain("https://site.dz/suivi?numero=291226-01#tel=0555123456");
    expect(mail.html).toContain("Amine &#60;b&#62;");
    expect(mail.html).not.toContain("<b>");
  });

  it("dit ce qu'il reste à payer quand l'appareil est prêt, pas au dépôt", () => {
    const repair = { email: "a@test.dz", fullName: "Amine", phone: "0555123456", reference: "R-291226-01", deviceName: "iPhone 13", issue: "Écran", amountDue: 8_000 };
    expect(repairMail("https://site.dz", repair, "ready").text).toContain("À payer : 8 000 DA");
    expect(repairMail("https://site.dz", repair, "received").text).not.toContain("À payer");
    expect(repairMail("https://site.dz", repair, "received").text).toContain("/suivi?type=reparation&numero=R-291226-01#tel=0555123456");
  });

  it("envoie le texte et le HTML dans le même email", () => {
    const mime = buildMime("shop@test.dz", { to: "a@test.dz", subject: "Essai", text: "Bonjour", html: "<p>Bonjour</p>" });
    expect(mime).toContain("multipart/alternative");
    expect(mime).toContain('Content-Type: text/html; charset="UTF-8"');
  });
});

describe("l'envoi", () => {
  const items = [{ reference: "IP-NEW-256", quantity: 1 }];

  it("envoie le récapitulatif quand la commande a un email, rien sans email", async () => {
    await createCatalog();
    const buyer = { fullName: "Amine Benali", phone: "0555123456", wilaya: "Alger", commune: "Kouba", address: "12 rue des Frères", acceptTerms: true };
    expect((await previewThenOrder(items, { ...buyer, email: "" })).status).toBe(201);
    expect(sent).not.toHaveBeenCalled();
    const response = await previewThenOrder(items, { ...buyer, email: "Amine@Test.dz" });
    expect(response.status).toBe(201);
    expect(mails()).toHaveLength(1);
    expect(mails()[0]!.to).toBe("amine@test.dz");
    expect(mails()[0]!.text).toContain(response.body.data.reference);
  });

  it("garde la commande quand l'envoi échoue", async () => {
    await createCatalog();
    sent.mockRejectedValue(new Error("Gmail en panne"));
    expect((await previewThenOrder(items, { fullName: "Amine Benali", phone: "0555123456", wilaya: "Alger", commune: "Kouba", address: "12 rue des Frères", acceptTerms: true, email: "a@test.dz" })).status).toBe(201);
    expect(await prisma.order.count()).toBe(1);
  });

  it("prévient au dépôt puis quand l'appareil est prêt", async () => {
    const agent = await adminAgent();
    const repair = await makeRepair(agent, { email: "client@test.dz", laborPrice: 8_000 });
    await setStatusOk(agent, repair.id, "quote");
    await setStatusOk(agent, repair.id, "in_repair");
    await setStatusOk(agent, repair.id, "ready");
    expect(mails().map((mail) => mail.subject)).toEqual([expect.stringContaining("bien arrivé"), expect.stringContaining("est prêt")]);
  });

  it("n'envoie pas plus de dix emails par jour à la même adresse", async () => {
    const repair = { email: "a@test.dz", fullName: "Amine", phone: "0555123456", reference: "R-1", deviceName: device.deviceName, issue: "Écran", amountDue: 0 };
    for (let i = 0; i <= PER_ADDRESS_PER_DAY; i += 1) await sendRepairMail(repair, "received");
    expect(sent).toHaveBeenCalledTimes(PER_ADDRESS_PER_DAY);
  });
});
