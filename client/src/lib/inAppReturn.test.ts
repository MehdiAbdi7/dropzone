import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isMetaInApp, refreshTopInset } from "./inAppReturn";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";

describe("retour dans Instagram", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("ne concerne que Instagram et Facebook sur iPhone et iPad", () => {
    expect(isMetaInApp(`${IPHONE} Mobile/15E148 Instagram 400.0`)).toBe(true);
    expect(isMetaInApp(`${IPHONE} Mobile/15E148 [FBAN/FBIOS;FBAV/500.0]`)).toBe(true);
    expect(isMetaInApp(`${IPHONE} Version/26.0 Mobile/15E148 Safari/604.1`)).toBe(false);
    expect(isMetaInApp("Mozilla/5.0 (Linux; Android 16) Instagram 400.0")).toBe(false);
  });

  it("change le réglage puis le remet, même après deux retours rapprochés", () => {
    const meta = { content: "width=device-width, initial-scale=1" };
    refreshTopInset(meta);
    refreshTopInset(meta);
    expect(meta.content).toBe("width=device-width, initial-scale=1, viewport-fit=cover");
    vi.runAllTimers();
    expect(meta.content).toBe("width=device-width, initial-scale=1");
  });
});
