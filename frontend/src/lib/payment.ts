import type { OrderSnapshot } from "@/lib/order";
import { paymentProvider } from "@/lib/payment/provider";

/**
 * PAYMENT ADAPTER — delegates cleanly to the active `PaymentProvider` (ZarinPal default, D13).
 */
export type PaymentSimulation = "success" | "failed" | "cancelled";

export interface InitiatePaymentResult {
  redirectUrl: string;
  authority?: string;
}

export async function initiatePayment(
  order: OrderSnapshot,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _simulation?: PaymentSimulation,
): Promise<InitiatePaymentResult> {
  const result = await paymentProvider.createPayment({
    orderCode: order.code,
    amount: order.total,
    description: `پرداخت سفارش ${order.code}`,
    mobile: order.customer.mobile,
  });
  return {
    authority: result.authority,
    redirectUrl: result.redirectUrl,
  };
}
