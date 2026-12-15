import { describe, expect, it } from "vitest";
import { summarizeFinance } from "../src/lib/finance";
import { isSafeExternalUrl } from "../worker/urls";

describe("validación de URLs externas", () => {
  it("acepta HTTPS público y rechaza protocolos, credenciales y hosts privados", () => {
    expect(isSafeExternalUrl("https://example.com/product")).toBe(true);
    expect(isSafeExternalUrl("http://example.com")).toBe(false);
    expect(isSafeExternalUrl("https://user:pass@example.com")).toBe(false);
    expect(isSafeExternalUrl("https://127.0.0.1/admin")).toBe(false);
    expect(isSafeExternalUrl("https://localhost/admin")).toBe(false);
  });
});

describe("cálculo financiero puro", () => {
  it("separa monedas y reconoce cada etapa una sola vez", () => {
    const result = summarizeFinance([
      { kind: "revenue", stage: "estimated", amountMinor: 1000, currency: "USD" },
      { kind: "revenue", stage: "confirmed", amountMinor: 2500, currency: "USD" },
      { kind: "expense", stage: "paid", amountMinor: 500, currency: "USD" },
      { kind: "revenue", stage: "received", amountMinor: 3000, currency: "UYU" },
    ]);
    expect(result).toEqual([
      expect.objectContaining({
        currency: "USD",
        revenueEstimatedMinor: 1000,
        operatingResultMinor: 2000,
      }),
      expect.objectContaining({
        currency: "UYU",
        revenueRecognizedMinor: 3000,
        operatingResultMinor: 3000,
      }),
    ]);
  });
});
