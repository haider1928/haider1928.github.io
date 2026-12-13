import type { Payment, PaymentProvider } from "./payments";

export class ManualPayoneerProvider implements PaymentProvider {
  async createPayment(payment: Omit<Payment, "id" | "paid_at">) {
    return {
      provider_ref: payment.provider_ref ?? null,
      payment_url: payment.payment_url ?? null,
    };
  }

  async verifyWebhook() {
    return null;
  }

  async markPaid() {
    // Marking is performed by an authenticated admin server function.
  }
}
