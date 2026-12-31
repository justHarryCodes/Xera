import { describe, expect, it } from "vitest";
import { normalizeNgPhone, onboardingSchema } from "@/lib/validation/onboarding";

describe("normalizeNgPhone", () => {
  it.each([
    ["0803 123 4567", "+2348031234567"],
    ["+2348031234567", "+2348031234567"],
    ["2349061234567", "+2349061234567"],
    ["0701-234-5678", "+2347012345678"],
  ])("%s → %s", (input, out) => expect(normalizeNgPhone(input)).toBe(out));

  it.each(["12345", "0603 123 4567", "+1 555 123 4567"])("rejects %s", (input) =>
    expect(normalizeNgPhone(input)).toBeNull(),
  );
});

describe("onboardingSchema", () => {
  const base = { fullName: "Ada Obi", phone: "08031234567", stateId: "25", lgaId: "3", lat: "", lng: "" };

  it("accepts a client", () => {
    expect(onboardingSchema.safeParse({ role: "CLIENT", ...base }).success).toBe(true);
  });

  it("requires an artisan's trade and converts form strings", () => {
    const r = onboardingSchema.safeParse({
      role: "ARTISAN", ...base, primaryTradeId: "7", rateType: "DAILY", rateNaira: "15000",
      serviceRadiusKm: "15", yearsExperience: "",
    });
    expect(r.success && r.data).toMatchObject({ primaryTradeId: 7, rateNaira: 15000, skillIds: [], phone: "+2348031234567" });
  });

  it("needs at least one category for a vendor", () => {
    const r = onboardingSchema.safeParse({
      role: "VENDOR", ...base, businessName: "Obi Tiles", businessType: "RETAILER", cacNumber: "",
      storeName: "Main", storeAddress: "12 Trade Fair, Ojo",
    });
    expect(r.success).toBe(false);
    expect(!r.success && r.error.issues[0].path).toEqual(["categoryIds"]);
  });

  it("rejects locations outside Nigeria", () => {
    expect(onboardingSchema.safeParse({ role: "CLIENT", ...base, lat: "51.5", lng: "-0.12" }).success).toBe(false);
  });
});
