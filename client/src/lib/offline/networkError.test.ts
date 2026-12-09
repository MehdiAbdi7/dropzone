import { describe, expect, it } from "vitest";
import { isNetworkError } from "../errors";

describe("isNetworkError", () => {
  it("reconnaît une panne de réseau et un délai dépassé", () => {
    expect(isNetworkError({ status: "FETCH_ERROR" })).toBe(true);
    expect(isNetworkError({ status: "TIMEOUT_ERROR" })).toBe(true);
  });
  it("ne prend pas pour une panne un refus du serveur ou une absence d'erreur", () => {
    expect(isNetworkError({ status: 403 })).toBe(false);
    expect(isNetworkError({ status: 500 })).toBe(false);
    expect(isNetworkError(undefined)).toBe(false);
  });
});
