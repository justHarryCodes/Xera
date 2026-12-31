import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/safe-next";
import { unlink } from "@/lib/unlink";

describe("safeNext (where to go after sign-in)", () => {
  it("keeps paths on this site", () => {
    expect(safeNext("/jobs/j_1")).toBe("/jobs/j_1");
    expect(safeNext("/jobs?view=saved&q=a")).toBe("/jobs?view=saved&q=a");
  });
  it("refuses every way of pointing at another site", () => {
    for (const bad of ["//evil.com", "/\\evil.com", "/\t/evil.com", "/\n/evil.com", "https://evil.com", "evil.com", "javascript:alert(1)", "", null, undefined, "/" + "a".repeat(400)]) {
      expect(safeNext(bad as string | null)).toBeNull();
    }
  });
});

describe("unlink (member text in emails)", () => {
  const detectable = (s: string) => /(https?:\/\/|www\.)[a-z0-9-]+\.[a-z]{2,}|[a-z0-9-]+\.(com|ng|net|org|io)\b|\S+@\S+\.[a-z]{2,}/i.test(s);
  it("breaks web and email addresses so mail apps don't link them", () => {
    for (const t of ["Pay at www.fake-xera.com now", "See https://scam.ng/pay", "email me: tunde@mail.com", "go to evil.com"]) {
      expect(detectable(t)).toBe(true);
      expect(detectable(unlink(t))).toBe(false);
    }
  });
  it("reads the same once the invisible spaces are removed", () => {
    const t = "Pay at www.fake-xera.com or a@b.co";
    expect(unlink(t).replace(/​/g, "")).toBe(t);
  });
  it("leaves ordinary text and money alone", () => {
    expect(unlink("Tile 40 m2. Budget ₦250,000.00, start Monday.")).toBe("Tile 40 m2. Budget ₦250,000.00, start Monday.");
  });
});
