import { describe, expect, it } from "vitest";
import { availableActions, nextStatus } from "@/lib/bookings";
import { bookingSchema, reviewSchema, todayInLagos } from "@/lib/validation/engagement";

describe("booking rules", () => {
  it("lets only the provider accept or decline a request", () => {
    expect(nextStatus("REQUESTED", "accept", "provider")).toBe("ACCEPTED");
    expect(nextStatus("REQUESTED", "decline", "provider")).toBe("DECLINED");
    expect(nextStatus("REQUESTED", "accept", "client")).toBeNull();
    expect(nextStatus("REQUESTED", "decline", "client")).toBeNull();
  });

  it("only completes accepted bookings", () => {
    expect(nextStatus("REQUESTED", "complete", "client")).toBeNull();
    expect(nextStatus("ACCEPTED", "complete", "client")).toBe("COMPLETED");
    expect(nextStatus("ACCEPTED", "complete", "provider")).toBe("COMPLETED");
  });

  it("never reopens a closed booking", () => {
    for (const s of ["DECLINED", "CANCELLED", "COMPLETED"] as const) {
      expect(availableActions(s, "client")).toEqual([]);
      expect(availableActions(s, "provider")).toEqual([]);
    }
  });

  it("shows each side the right buttons", () => {
    expect(availableActions("REQUESTED", "client")).toEqual(["cancel"]);
    expect(availableActions("REQUESTED", "provider")).toEqual(["accept", "decline"]);
    expect(availableActions("ACCEPTED", "client")).toEqual(["cancel", "complete"]);
    expect(availableActions("ACCEPTED", "provider")).toEqual(["cancel", "complete"]);
  });
});

describe("booking form", () => {
  const ok = {
    providerId: "u1", title: "Tile my kitchen", details: "About 20 square metres of floor tiles.",
    preferredDate: todayInLagos(), stateId: "25", lgaId: "26", address: "", budgetNaira: "150,000",
  };

  it("accepts a valid request and converts the budget", () => {
    const r = bookingSchema.parse(ok);
    expect(r.budgetNaira).toBe(150000);
    expect(r.address).toBeNull();
  });

  it("rejects past dates and silly budgets", () => {
    expect(bookingSchema.safeParse({ ...ok, preferredDate: "2020-01-01" }).success).toBe(false);
    expect(bookingSchema.safeParse({ ...ok, budgetNaira: "-5" }).success).toBe(false);
    expect(bookingSchema.safeParse({ ...ok, budgetNaira: "abc" }).success).toBe(false);
  });

  it("uses Lagos time for today", () => {
    // 23:30 UTC on 31 Dec is already 1 Jan in Lagos (UTC+1).
    expect(todayInLagos(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
  });
});

describe("review form", () => {
  it("needs 1 to 5 stars", () => {
    expect(reviewSchema.safeParse({ rating: "0" }).success).toBe(false);
    expect(reviewSchema.safeParse({ rating: "6" }).success).toBe(false);
    expect(reviewSchema.parse({ rating: "4", body: "  " })).toEqual({ rating: 4, body: null });
  });
});

describe("shortName", () => {
  it("keeps the first name and the last initial", async () => {
    const { shortName } = await import("@/lib/format");
    expect(shortName("Adaeze Okafor")).toBe("Adaeze O.");
    expect(shortName("  Musa   Bello Ibrahim ")).toBe("Musa I.");
    expect(shortName("Tunde")).toBe("Tunde");
    expect(shortName(null)).toBe("Xera member");
  });
});

describe("job post form", () => {
  it("needs a trade and turns the budget into naira", async () => {
    const { jobSchema } = await import("@/lib/validation/engagement");
    const ok = jobSchema.safeParse({ tradeId: "9", title: "Retile bathroom", details: "Two bathrooms, old tiles out.", stateId: "25", lgaId: "26", budgetNaira: "₦200,000" });
    expect(ok.success && ok.data.budgetNaira).toBe(200000);
    const bad = jobSchema.safeParse({ title: "Retile bathroom", details: "Two bathrooms, old tiles out.", stateId: "25", lgaId: "26" });
    expect(bad.success).toBe(false);
  });
});
