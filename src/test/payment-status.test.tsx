import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { StatusChangeDialog } from "@/components/portal/StatusChangeDialog";
import { paymentStatusUpdate } from "@/lib/payments";

describe("payment status changes", () => {
  it("does not mark a payment paid until the confirmation dialog is submitted", async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    render(
      <StatusChangeDialog
        label="Payment"
        current="due"
        options={["queued", "due", "paid", "refunded"]}
        onConfirm={onConfirm}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Change payment" }));
    fireEvent.change(screen.getByLabelText("New payment status"), {
      target: { value: "paid" },
    });

    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Confirm status" }));
    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith("paid"));
  });

  it("sets a paid timestamp only for the paid status", () => {
    expect(paymentStatusUpdate("paid", "2026-01-01T00:00:00.000Z")).toEqual({
      status: "paid",
      paid_at: "2026-01-01T00:00:00.000Z",
    });
    expect(paymentStatusUpdate("due", "2026-01-01T00:00:00.000Z")).toEqual({
      status: "due",
      paid_at: null,
    });
  });
});
