export const ORDER_STATUSES = [
  "requested",
  "quoted",
  "accepted",
  "awaiting_payment",
  "in_progress",
  "review",
  "completed",
  "cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

const transitions: Record<OrderStatus, readonly OrderStatus[]> = {
  requested: ["quoted", "cancelled"],
  quoted: ["accepted", "cancelled"],
  accepted: ["awaiting_payment", "in_progress", "cancelled"],
  awaiting_payment: ["in_progress", "cancelled"],
  in_progress: ["review", "cancelled"],
  review: ["in_progress", "completed", "cancelled"],
  completed: [],
  cancelled: [],
};

export function isAllowedOrderTransition(from: OrderStatus, to: OrderStatus): boolean {
  return transitions[from].includes(to);
}

export function allowedOrderTransitions(from: OrderStatus): readonly OrderStatus[] {
  return transitions[from];
}

export function visiblePaymentsForOrders<T extends { order_id: string; status: string }>(
  payments: readonly T[],
  orders: readonly { id: string; status: OrderStatus }[],
): T[] {
  const cancelledOrderIds = new Set(
    orders.filter((order) => order.status === "cancelled").map((order) => order.id),
  );
  return payments.filter(
    (payment) => !cancelledOrderIds.has(payment.order_id) || payment.status === "paid",
  );
}

export function canPayOrder(
  orderStatus: OrderStatus,
  paymentStatus: "due" | "to_verify" | "paid",
): boolean {
  return orderStatus !== "cancelled" && orderStatus !== "completed" && paymentStatus === "due";
}

export function assertOrderOwner(
  order: { user_id: string | null } | null,
  userId: string,
): asserts order is { user_id: string } {
  if (!order || order.user_id !== userId) {
    throw new Error("This order isn't available in your account.");
  }
}

export function isPaymentOverdue(
  payment: { status: "due" | "to_verify" | "paid"; due_date: string | null },
  today = new Date().toISOString().slice(0, 10),
): boolean {
  return payment.status === "due" && payment.due_date !== null && payment.due_date < today;
}
