"use client";

import { createPaymentOrder, reportPaymentFailed, verifyPayment } from "./api";
import type { CreditPack, Currency, UserAccount } from "./types";

/** Razorpay Checkout, loaded only when someone clicks Buy (same approach as Studio). */
const CHECKOUT_SRC = "https://checkout.razorpay.com/v1/checkout.js";

interface RazorpayResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

type RazorpayCtor = new (options: Record<string, unknown>) => {
  open: () => void;
  on: (event: string, cb: (res: unknown) => void) => void;
};

declare global {
  interface Window {
    Razorpay?: RazorpayCtor;
  }
}

function loadCheckout(): Promise<RazorpayCtor> {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${CHECKOUT_SRC}"]`);
    const script = existing ?? document.createElement("script");
    script.src = CHECKOUT_SRC;
    script.async = true;
    script.onload = () =>
      window.Razorpay ? resolve(window.Razorpay) : reject(new Error("The payment window failed to load."));
    script.onerror = () =>
      reject(new Error("Could not load the payment window. Check your connection and try again."));
    if (!existing) document.body.appendChild(script);
  });
}

export type CheckoutResult =
  | { status: "paid"; user: UserAccount; message: string }
  | { status: "cancelled" }
  | { status: "failed"; message: string };

/** Opens Razorpay Checkout for a credit pack and adds the credits once paid. */
export async function buyCreditPack(packId: CreditPack["id"], currency: Currency): Promise<CheckoutResult> {
  const [Razorpay, order] = await Promise.all([loadCheckout(), createPaymentOrder(packId, currency)]);
  return new Promise<CheckoutResult>((resolve) => {
    let settled = false;
    const finish = (r: CheckoutResult) => {
      if (!settled) {
        settled = true;
        resolve(r);
      }
    };
    const rzp = new Razorpay({
      key: order.key_id,
      order_id: order.order_id,
      amount: order.amount,
      currency: order.currency,
      name: order.name,
      description: order.description,
      prefill: order.prefill,
      theme: { color: "#1d9e75" },
      handler: async (res: RazorpayResponse) => {
        try {
          const verified = await verifyPayment(res);
          finish({ status: "paid", user: verified.user, message: verified.message });
        } catch (err) {
          finish({
            status: "failed",
            message: `${err instanceof Error ? err.message : "Payment check failed."} If money left your account, the credits are added automatically within a few minutes.`,
          });
        }
      },
      modal: { ondismiss: () => finish({ status: "cancelled" }) },
    });
    rzp.on("payment.failed", () => {
      void reportPaymentFailed(order.order_id);
      finish({ status: "failed", message: "The payment did not go through. Please try again." });
    });
    rzp.open();
  });
}

export function formatMoney(amount: number, currency: Currency): string {
  return currency === "INR" ? `₹${amount.toLocaleString("en-IN")}` : `$${amount.toLocaleString("en-US")}`;
}
