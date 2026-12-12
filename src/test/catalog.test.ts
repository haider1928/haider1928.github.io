import { describe, expect, it } from "vitest";
import { statusFor } from "@/lib/portal";
import { fromPrice, packagePrice } from "@/lib/price";
import { createLimiter } from "@/lib/rate-limit";
import { seedServices } from "@/lib/seed";

describe("catalog and portal rules", () => {
  it("prices every package", () => {
    for (const s of seedServices)
      for (const p of s.packages) {
        expect(p.price_amount, `${s.slug} ${p.name}`).toBeGreaterThan(0);
        expect(p.price_max, `${s.slug} ${p.name}`).toBeGreaterThanOrEqual(p.price_amount!);
      }
  });
  it("gives business websites three tiers and a from-price", () => {
    const cafe = seedServices.find((s) => s.slug === "coffee-shop-website")!;
    expect(cafe.packages.map((p) => p.name)).toEqual(["Basic", "Standard", "Pro"]);
    expect(fromPrice(cafe)).toBe("from $1,200");
    expect(packagePrice(cafe.packages[0]!)).toBe("$1,200–$2,200");
  });
  it("completes a project at 100%", () => {
    expect(statusFor(100)).toBe("completed");
    expect(statusFor(40)).toBe("in_progress");
  });
  it("limits one visitor and frees them after the window", () => {
    const allow = createLimiter(2, 1000);
    expect([allow("a", 0), allow("a", 1), allow("a", 2), allow("b", 2)]).toEqual([
      true,
      true,
      false,
      true,
    ]);
    expect(allow("a", 1500)).toBe(true);
  });
});
