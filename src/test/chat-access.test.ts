import { describe, expect, it } from "vitest";
import { canAccessConversation } from "@/lib/chat-access";

describe("assistant conversation access", () => {
  it("allows the owning authenticated user", () => {
    expect(canAccessConversation("user-a", "user-a")).toBe(true);
  });

  it("denies another user and anonymous viewers", () => {
    expect(canAccessConversation("user-a", "user-b")).toBe(false);
    expect(canAccessConversation("user-a", null)).toBe(false);
    expect(canAccessConversation(null, "user-a")).toBe(false);
  });
});
