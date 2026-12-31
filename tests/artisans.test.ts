import { describe, expect, it } from "vitest";
import { formatRate } from "@/lib/rates";
import { artisanSearchHref, locationHref, parseArtisanSearch } from "@/lib/search-params";

describe("artisan search params", () => {
  it("parses filters and falls back to defaults", () => {
    expect(parseArtisanSearch({ trade: "9", verified: "1", sort: "experience", lga: "26" })).toMatchObject({
      tradeId: 9, verifiedOnly: true, sort: "experience", lgaId: 26, page: 1,
    });
    expect(parseArtisanSearch({ sort: "hacker", verified: "yes" })).toMatchObject({ sort: "nearest", verifiedOnly: false });
  });

  it("round-trips through artisanSearchHref", () => {
    const href = artisanSearchHref({ tradeId: 9, lgaId: 26, verifiedOnly: true, sort: "rate", page: 2 });
    expect(href).toBe("/artisans?trade=9&lga=26&verified=1&sort=rate&page=2");
    expect(parseArtisanSearch(Object.fromEntries(new URL(href, "http://x").searchParams))).toMatchObject({
      tradeId: 9, lgaId: 26, verifiedOnly: true, sort: "rate", page: 2,
    });
  });

  it("locationHref carries only the location", () => {
    expect(locationHref("/artisans/a1", { lat: 6.52437, lng: 3.37921, lgaId: 4 })).toBe("/artisans/a1?lat=6.524&lng=3.379");
    expect(locationHref("/artisans", { lat: null, lng: null, lgaId: null })).toBe("/artisans");
  });
});

describe("formatRate", () => {
  it("describes each rate type", () => {
    expect(formatRate("DAILY", 1500000)).toBe("From ₦15,000 / day");
    expect(formatRate("PER_JOB", 2500000)).toBe("From ₦25,000 per job");
    expect(formatRate("NEGOTIABLE", null)).toBe("Rate negotiable");
    expect(formatRate("DAILY", null)).toBe("Rate negotiable");
  });
});
