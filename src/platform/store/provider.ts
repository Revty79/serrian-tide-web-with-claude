import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";

/**
 * Everything the site needs from a payment company. A real one is added by writing
 * another object of this shape and choosing it with SERRIAN_PAYMENTS. Nothing else changes.
 */
export interface PaymentProvider {
  id: string;
  label: string;
  /** True when no money moves. The site says so wherever someone pays. */
  test: boolean;
  startPayment(input: { orderId: string; number: number; amountCents: number; currency: string; recurring: "month" | "year" | null }): Promise<{ reference: string; url: string }>;
  cancelPayment(reference: string): Promise<void>;
  refund(input: { paymentReference: string; amountCents: number; currency: string; idempotencyKey: string }): Promise<{ reference: string }>;
  /** Stop or resume renewal at the end of the paid period. */
  setRenewal(subscriptionReference: string, renews: boolean): Promise<void>;
  /** What the next renewal charges, after a plan change. */
  changeRenewal(subscriptionReference: string, input: { amountCents: number; interval: "month" | "year" }): Promise<void>;
  /** Checks the signature, then translates the message. Throws when it isn't genuine. */
  readNotification(body: string, headers: Headers): ProviderEvent[];
}

export const providerEventSchema = z.object({
  id: z.string().min(1).max(200),
  type: z.enum(["payment.succeeded", "payment.failed", "payment.canceled", "subscription.renewed", "subscription.payment-failed", "subscription.ended"]),
  reference: z.string().min(1).max(200),
  amountCents: z.number().int().min(0).optional(),
  currency: z.string().length(3).optional(),
  subscriptionReference: z.string().max(200).optional(),
}).strict();
export type ProviderEvent = z.infer<typeof providerEventSchema>;

const secret = () => {
  const value = process.env.SERRIAN_SANDBOX_SECRET || process.env.BETTER_AUTH_SECRET;
  if (!value) throw new Error("Set BETTER_AUTH_SECRET.");
  return "sandbox-payments:" + value;
};
const sign = (body: string) => createHmac("sha256", secret()).update(body).digest("hex");

/** Builds the message a payment company would send. Only the test payment page and tests use it. */
export function sandboxNotification(event: Omit<ProviderEvent, "id"> & { id?: string }) {
  const body = JSON.stringify([{ id: "test_evt_" + randomUUID(), ...event }]);
  return { body, headers: new Headers({ "x-serrian-signature": sign(body) }) };
}

const sandbox: PaymentProvider = {
  id: "sandbox", label: "Test payments", test: true,
  async startPayment({ orderId }) { return { reference: "test_pay_" + orderId, url: `/shop/pay/${orderId}` }; },
  async cancelPayment() {},
  async refund({ idempotencyKey }) { return { reference: "test_refund_" + idempotencyKey }; },
  async setRenewal() {},
  async changeRenewal() {},
  readNotification(body, headers) {
    const given = Buffer.from(headers.get("x-serrian-signature") ?? "", "hex"), expected = Buffer.from(sign(body), "hex");
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw new Error("The payment notification is not genuine.");
    return z.array(providerEventSchema).max(50).parse(JSON.parse(body));
  },
};

const providers: Record<string, PaymentProvider> = { sandbox };

/** Null until payments are set up. Paid products then show, but can't be bought. */
export function paymentProvider(): PaymentProvider | null {
  return providers[process.env.SERRIAN_PAYMENTS?.trim() ?? ""] ?? null;
}
export const providerById = (id: string) => paymentProvider()?.id === id ? paymentProvider() : null;
