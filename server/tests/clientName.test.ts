import { describe, expect, it } from "vitest";
import { exchangeBodySchema } from "../src/modules/exchanges/exchange.schema.js";
import { editOrderBodySchema, phoneOrderBodySchema, storeSaleBodySchema } from "../src/modules/orders/order.schema.js";
import { repairBodySchema, repairPatchSchema } from "../src/modules/repairs/repair.schema.js";

// 16/12, demande des gérants : le magasin note le nom ET le téléphone de chaque client.
const BAD_NAMES = [undefined, "", "   ", "Al"];
const nameRefused = (result: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) =>
  result.error?.issues.some((issue) => issue.path[0] === "fullName") ?? false;

const phone = "0555 12 34 56";
const lines = [{ reference: "IP15", quantity: 1 }];
const creations = {
  "vente au magasin": [storeSaleBodySchema, { phone, method: "cash", lines }],
  "commande par téléphone": [phoneOrderBodySchema, { phone, lines, fulfillment: "pickup", reservationMode: "unlimited" }],
  échange: [exchangeBodySchema, { phone, method: "cash", lines, tradeIns: [] }],
  réparation: [repairBodySchema, { phone, deviceName: "iPhone 12", issue: "Écran cassé" }],
} as const;

describe("nom du client obligatoire au magasin", () => {
  for (const [label, [schema, body]] of Object.entries(creations)) {
    it(`${label} : refuse un nom absent, vide ou trop court`, () => {
      for (const fullName of BAD_NAMES) expect(nameRefused(schema.safeParse({ ...body, fullName })), `« ${fullName} »`).toBe(true);
      expect(nameRefused(schema.safeParse({ ...body, fullName: "Ali" }))).toBe(false);
    });
  }

  it("une modification peut taire le nom, pas le vider", () => {
    for (const schema of [editOrderBodySchema, repairPatchSchema]) {
      expect(nameRefused(schema.safeParse({}))).toBe(false);
      expect(nameRefused(schema.safeParse({ fullName: "" }))).toBe(true);
    }
  });
});
