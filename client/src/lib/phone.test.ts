import { describe, expect, it } from "vitest";
import { telHref } from "./phone";

describe("telHref", () => {
  it("retire les espaces d'un numéro algérien écrit pour être lu", () => {
    expect(telHref("07 95 13 19 17")).toBe("tel:0795131917");
    expect(telHref("05 50 61 12 57")).toBe("tel:0550611257");
  });

  it("retire aussi les points, les tirets et les parenthèses", () => {
    expect(telHref("05.50.61.12.57")).toBe("tel:0550611257");
    expect(telHref("0550-61-12-57")).toBe("tel:0550611257");
    expect(telHref("(0550) 61 12 57")).toBe("tel:0550611257");
  });

  it("garde le + d'un numéro international", () => {
    expect(telHref("+213 550 61 12 57")).toBe("tel:+213550611257");
  });
});
