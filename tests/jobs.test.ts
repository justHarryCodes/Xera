import { describe, expect, it } from "vitest";
import { canResendQuote, filtersToQuery, hasFilters, isOwnJobPhoto, nextQuoteStatus, parseJobFilters } from "@/lib/jobs";
import { jobAlertSchema, jobSchema, quoteSchema, reportSchema, todayInLagos } from "@/lib/validation/engagement";

describe("quote status", () => {
  it("lets the poster shortlist, decline or accept a waiting quote", () => {
    expect(nextQuoteStatus("SENT", "shortlist")).toBe("SHORTLISTED");
    expect(nextQuoteStatus("VIEWED", "decline")).toBe("DECLINED");
    expect(nextQuoteStatus("SHORTLISTED", "accept")).toBe("ACCEPTED");
  });
  it("doesn't shortlist twice", () => expect(nextQuoteStatus("SHORTLISTED", "shortlist")).toBeNull());
  it("treats decided and withdrawn quotes as final", () => {
    for (const from of ["DECLINED", "ACCEPTED", "WITHDRAWN"] as const) {
      for (const a of ["shortlist", "decline", "accept", "withdraw"] as const) expect(nextQuoteStatus(from, a)).toBeNull();
    }
  });
  it("lets a pro resend unless the poster decided", () => {
    expect(canResendQuote(null)).toBe(true);
    expect(canResendQuote("WITHDRAWN")).toBe(true);
    expect(canResendQuote("SHORTLISTED")).toBe(true);
    expect(canResendQuote("DECLINED")).toBe(false);
    expect(canResendQuote("ACCEPTED")).toBe(false);
  });
});

describe("job filters", () => {
  it("reads the query string and ignores junk", () => {
    const f = parseJobFilters({ q: " tiles ", trade: "9", radius: "25", min: "₦100,000", max: "50000", posted: "7" });
    expect(f).toEqual({ q: "tiles", tradeId: 9, radiusKm: 25, minBudgetKobo: 5_000_000, maxBudgetKobo: 10_000_000, postedDays: 7 });
    expect(parseJobFilters({ trade: "x", radius: "33", posted: "2", min: "-5" })).toEqual({ q: null, tradeId: null, radiusKm: null, minBudgetKobo: null, maxBudgetKobo: null, postedDays: null });
  });
  it("round-trips through the query string", () => {
    const f = parseJobFilters({ q: "pop", trade: "10", min: "200000" });
    expect(parseJobFilters(filtersToQuery(f))).toEqual(f);
    expect(hasFilters(parseJobFilters({}))).toBe(false);
  });
});

describe("job photos", () => {
  const key = "job/u_ada/0b0b5a6e-3c1f-4bb0-9a1e-2f1d2c3b4a59.jpg";
  it("accepts the poster's own uploads and photos already on the post", () => {
    expect(isOwnJobPhoto(key, "u_ada")).toBe(true);
    expect(isOwnJobPhoto("https://example.com/x.jpg", "u_ada", ["https://example.com/x.jpg"])).toBe(true);
  });
  it("rejects other people's uploads and other kinds", () => {
    expect(isOwnJobPhoto(key, "u_bola")).toBe(false);
    expect(isOwnJobPhoto("product/u_ada/0b0b5a6e-3c1f-4bb0-9a1e-2f1d2c3b4a59.jpg", "u_ada")).toBe(false);
  });
});

describe("validation", () => {
  const base = { tradeId: "9", title: "Tile the kitchen", details: "About 20 m2 of floor tiles", stateId: "25", lgaId: "26" };
  it("fills job post defaults", () => {
    const j = jobSchema.parse(base);
    expect(j).toMatchObject({ start: "FLEXIBLE", materials: "DISCUSS", siteVisit: false, photoKeys: [] });
    expect(jobSchema.parse({ ...base, siteVisit: "on" }).siteVisit).toBe(true);
  });
  it("caps photos at 6", () => expect(jobSchema.safeParse({ ...base, photoKeys: Array(7).fill("k") }).success).toBe(false));
  it("checks quotes", () => {
    const ok = quoteSchema.parse({ priceNaira: "₦250,000", startDate: todayInLagos(), note: "Two tilers, five days." });
    expect(ok.priceNaira).toBe(250_000);
    expect(quoteSchema.safeParse({ priceNaira: "500", startDate: todayInLagos(), note: "Two tilers, five days." }).success).toBe(false);
    expect(quoteSchema.safeParse({ priceNaira: "5000", startDate: "2020-01-01", note: "Two tilers, five days." }).success).toBe(false);
    expect(quoteSchema.safeParse({ priceNaira: "5000", startDate: todayInLagos(), note: "short" }).success).toBe(false);
  });
  it("checks reports and alerts", () => {
    expect(reportSchema.safeParse({ reason: "NOPE" }).success).toBe(false);
    expect(reportSchema.parse({ reason: "SCAM", note: "" }).note).toBeNull();
    expect(jobAlertSchema.parse({ tradeId: "9" })).toEqual({ q: null, tradeId: 9, lgaId: null, radiusKm: 25, minBudgetKobo: null });
    expect(jobAlertSchema.safeParse({ radiusKm: "33" }).success).toBe(false);
  });
});
