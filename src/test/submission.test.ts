import { describe, expect, it } from "vitest";
import { isBot, isRateLimited, submissionSchema } from "@/lib/submission-schema";

const base = { purpose: "business", name: "Ali", email: "ali@example.com", emailRequired: true };

describe("submission rules", () => {
  it("requires at least one contact method", () => {
    expect(submissionSchema.safeParse({ ...base, email: "" }).success).toBe(false);
    expect(
      submissionSchema.safeParse({ ...base, email: "", phone: "+92 300 1234567" }).success,
    ).toBe(true);
  });
  it("rejects submissions without email or phone", () => {
    expect(
      submissionSchema.safeParse({ ...base, purpose: "exploring", email: "", emailRequired: false })
        .success,
    ).toBe(false);
  });
  it("requires authorization confirmation for security reviews", () => {
    expect(submissionSchema.safeParse({ ...base, securityReview: true }).success).toBe(false);
    expect(
      submissionSchema.safeParse({
        ...base,
        securityReview: true,
        authorizationConfirmed: true,
      }).success,
    ).toBe(true);
  });
  it("treats a filled honeypot as a bot", () => {
    expect(isBot(submissionSchema.parse({ ...base, website: "spam.com" }))).toBe(true);
  });
  it("blocks the 4th request in the window, allows the 3rd", () => {
    expect(isRateLimited(2)).toBe(false);
    expect(isRateLimited(3)).toBe(true);
  });
});
