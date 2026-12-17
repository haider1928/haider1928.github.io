import { describe, expect, it } from "vitest";
import {
  assertOrderOwner,
  isAllowedOrderTransition,
  isPaymentOverdue,
} from "@/lib/orders.domain";

describe("order status transitions", () => {
  it("allows only the configured forward and cancellation transitions", () => {
    expect(isAllowedOrderTransition("requested", "quoted")).toBe(true);
    expect(isAllowedOrderTransition("quoted", "accepted")).toBe(true);
    expect(isAllowedOrderTransition("review", "completed")).toBe(true);
    expect(isAllowedOrderTransition("in_progress", "requested")).toBe(false);
    expect(isAllowedOrderTransition("completed", "in_progress")).toBe(false);
    expect(isAllowedOrderTransition("cancelled", "requested")).toBe(false);
  });
});

describe("order access control", () => {
  it("allows the owner and rejects missing or different owners", () => {
    expect(() => assertOrderOwner({ user_id: "client-a" }, "client-a")).not.toThrow();
    expect(() => assertOrderOwner({ user_id: "client-b" }, "client-a")).toThrow(
      "This order isn't available in your account.",
    );
    expect(() => assertOrderOwner(null, "client-a")).toThrow();
  });
});

describe("payment overdue calculation", () => {
  it("marks only past-due unpaid payments overdue", () => {
    expect(isPaymentOverdue({ status: "due", due_date: "2026-12-16" }, "2026-12-17")).toBe(true);
    expect(isPaymentOverdue({ status: "due", due_date: "2026-12-17" }, "2026-12-17")).toBe(false);
    expect(isPaymentOverdue({ status: "to_verify", due_date: "2026-12-16" }, "2026-12-17")).toBe(
      false,
    );
  });
});
