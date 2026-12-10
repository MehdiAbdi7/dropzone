import { describe, expect, it } from "vitest";
import { parseLastOrder } from "./lastOrder";

describe("parseLastOrder : la dernière commande passée depuis ce navigateur", () => {
  const now = Date.UTC(2026, 11, 10);
  const kept = (over: object = {}) => JSON.stringify({ reference: "101226-01", phone: "0555123456", savedAt: now, ...over });

  it("rend le numéro et le téléphone pendant 30 jours", () => {
    expect(parseLastOrder(kept(), now)).toMatchObject({ reference: "101226-01", phone: "0555123456" });
    expect(parseLastOrder(kept(), now + 29 * 86_400_000)).not.toBeNull();
  });

  it("l'oublie ensuite", () => {
    expect(parseLastOrder(kept(), now + 31 * 86_400_000)).toBeNull();
  });

  it("ignore un contenu absent ou abîmé", () => {
    for (const raw of [null, "", "abc", "null", "{}", kept({ phone: 5 }), kept({ savedAt: "hier" })]) expect(parseLastOrder(raw, now)).toBeNull();
  });
});
