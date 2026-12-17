export type PaymentStatus = "due" | "to_verify" | "paid";

export type Payment = {
  id: string;
  order_id: string;
  title: string;
  description: string;
  amount_usd: number;
  status: PaymentStatus;
  due_date: string | null;
  was_refunded: boolean;
  provider: string;
  provider_ref: string | null;
  payment_url: string | null;
  due_order: number;
  paid_at: string | null;
};

export function paymentStatusUpdate(status: PaymentStatus, paidAt = new Date().toISOString()) {
  return status === "paid" ? { status, paid_at: paidAt } : { status, paid_at: null };
}

export interface PaymentProvider {
  createPayment(
    payment: Omit<Payment, "id" | "paid_at">,
  ): Promise<Pick<Payment, "provider_ref" | "payment_url">>;
  verifyWebhook(request: Request): Promise<{ providerRef: string } | null>;
  markPaid(paymentId: string): Promise<void>;
}
