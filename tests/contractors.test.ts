import { describe, expect, it } from "vitest";
import { initials, statesSummary } from "@/lib/format";
import { contractorSearchHref, parseContractorSearch } from "@/lib/search-params";
import { onboardingSchema } from "@/lib/validation/onboarding";

describe("contractor search params", () => {
  it("only allows contractor sorts", () => {
    expect(parseContractorSearch({ sort: "rate" }).sort).toBe("nearest");
    expect(parseContractorSearch({ sort: "experience", trade: "2", lga: "1" })).toMatchObject({
      sort: "experience", tradeId: 2, lgaId: 1,
    });
  });

  it("builds /contractors links", () => {
    expect(contractorSearchHref({ lgaId: 1, tradeId: 2, verifiedOnly: true })).toBe("/contractors?trade=2&lga=1&verified=1");
  });
});

describe("formatting", () => {
  it("summarises long state lists", () => {
    expect(statesSummary(["Lagos", "Ogun"])).toBe("Lagos, Ogun");
    expect(statesSummary(["Abia", "FCT", "Lagos", "Ogun", "Oyo"])).toBe("Abia, FCT, Lagos +2 more");
  });
  it("makes initials", () => {
    expect(initials("Kola Builds & Sons")).toBe("KB");
    expect(initials("  emeka ")).toBe("E");
  });
});

describe("contractor onboarding", () => {
  const base = {
    role: "CONTRACTOR", fullName: "Kola Adebayo", phone: "08055551234", stateId: "25", lgaId: "14",
    companyName: "Kola Builds", yearsExperience: "12", tradeIds: ["2"],
  };
  it("service states are optional", () => {
    const r = onboardingSchema.safeParse(base);
    expect(r.success && r.data.role === "CONTRACTOR" && r.data.serviceStateIds).toEqual([]);
  });
  it("accepts ticked service states", () => {
    const r = onboardingSchema.safeParse({ ...base, serviceStateIds: ["28", "15"] });
    expect(r.success && r.data.role === "CONTRACTOR" && r.data.serviceStateIds).toEqual([28, 15]);
  });
});

import { tradeStem } from "@/lib/keywords";
describe("tradeStem", () => {
  it.each([
    ["tiler", "til"], ["Plumbers", "plumb"], ["electrician", "electric"], ["painter", "paint"],
    ["roofer", "roof"], ["POP", "pop"], ["mason", "mason"], ["tiling", "til"], ["fabricator", "fabricat"], ["tile", "til"], ["Tiles", "til"],
  ])("%s → %s", (input, stem) => expect(tradeStem(input)).toBe(stem));
});
