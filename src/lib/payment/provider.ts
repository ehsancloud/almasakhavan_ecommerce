/**
 * ABSTRACT PAYMENT PROVIDER (D13 — ZarinPal default).
 * Supports idempotent callback verification and safe mock gateway simulation.
 */

import { STORAGE_KEYS } from "@/lib/config/storage-keys";

export const PAYMENT_TX_STORAGE_KEY = STORAGE_KEYS.paymentTx;

export type PaymentGatewayKey = "zarinpal";

export interface PaymentTransaction {
  authority: string;
  orderCode: string;
  amount: number;
  gateway: PaymentGatewayKey;
  status: "pending" | "success" | "failed" | "cancelled";
  refId?: string;
  failureReason?: string;
  createdAt: string;
  verifiedAt?: string;
}

export interface CreatePaymentResult {
  authority: string;
  redirectUrl: string;
}

export interface VerifyPaymentResult {
  ok: boolean;
  alreadyVerified: boolean;
  transaction: PaymentTransaction | null;
  refId?: string;
  reason?: string;
}

export interface PaymentProvider {
  readonly id: PaymentGatewayKey;
  createPayment(input: {
    orderCode: string;
    amount: number;
    description: string;
    mobile?: string;
  }): Promise<CreatePaymentResult>;
  verifyPayment(input: {
    authority: string;
    status: "OK" | "NOK" | "CANCEL";
  }): Promise<VerifyPaymentResult>;
}

function readTransactions(): Record<string, PaymentTransaction> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(PAYMENT_TX_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, PaymentTransaction>) : {};
  } catch {
    return {};
  }
}

function writeTransactions(map: Record<string, PaymentTransaction>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PAYMENT_TX_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors.
  }
}

export function getPaymentTransaction(authority: string): PaymentTransaction | null {
  return readTransactions()[authority] ?? null;
}

function generateAuthority(): string {
  const num = Math.floor(1000000000 + Math.random() * 8999999999);
  return `A0000000000000000000000000${num}`;
}

export const zarinpalMockProvider: PaymentProvider = {
  id: "zarinpal",

  async createPayment({ orderCode, amount }) {
    const authority = generateAuthority();
    const tx: PaymentTransaction = {
      authority,
      orderCode,
      amount,
      gateway: "zarinpal",
      status: "pending",
      createdAt: new Date().toISOString(),
    };
    const all = readTransactions();
    all[authority] = tx;
    writeTransactions(all);

    const qs = new URLSearchParams({
      authority,
      order: orderCode,
      amount: String(amount),
    });
    return {
      authority,
      redirectUrl: `/payment/mock-gateway?${qs.toString()}`,
    };
  },

  async verifyPayment({ authority, status }) {
    const all = readTransactions();
    const tx = all[authority];
    if (!tx) {
      return {
        ok: false,
        alreadyVerified: false,
        transaction: null,
        reason: "verification-failed",
      };
    }

    // Idempotency guard: refresh / double-click / Back returns cached verification result.
    if (tx.verifiedAt) {
      return {
        ok: tx.status === "success",
        alreadyVerified: true,
        transaction: tx,
        refId: tx.refId,
        reason: tx.failureReason,
      };
    }

    const nowIso = new Date().toISOString();
    if (status === "OK") {
      tx.status = "success";
      tx.refId = String(Math.floor(10000000 + Math.random() * 89999999));
      tx.verifiedAt = nowIso;
    } else if (status === "CANCEL") {
      tx.status = "cancelled";
      tx.failureReason = "cancelled";
      tx.verifiedAt = nowIso;
    } else {
      tx.status = "failed";
      tx.failureReason = "bank-error";
      tx.verifiedAt = nowIso;
    }

    all[authority] = tx;
    writeTransactions(all);

    return {
      ok: tx.status === "success",
      alreadyVerified: false,
      transaction: tx,
      refId: tx.refId,
      reason: tx.failureReason,
    };
  },
};

export const paymentProvider: PaymentProvider = zarinpalMockProvider;
