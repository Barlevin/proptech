import { env } from '../../config/env';
import { hmacSha256, safeEqual } from '../../lib/crypto';

export interface CheckoutRequest {
  paymentId: string;
  amount: number;
  currency: string;
  description: string;
}

export interface CheckoutSession {
  providerRef: string;
  checkoutUrl: string;
}

export interface WebhookEvent {
  paymentId: string;
  providerRef: string;
  status: 'succeeded' | 'failed';
}

/**
 * A payment gateway (Meshulam / Tranzila / CreditGuard in production).
 * Payment state changes only through `parseWebhook`, never from the client.
 */
export interface PaymentProvider {
  readonly name: string;
  createCheckout(req: CheckoutRequest): Promise<CheckoutSession>;
  parseWebhook(rawBody: string, headers: Record<string, string | string[] | undefined>): WebhookEvent;
}

export const MOCK_SIGNATURE_HEADER = 'x-mock-signature';

export class MockPaymentProvider implements PaymentProvider {
  readonly name = 'mock';

  async createCheckout(req: CheckoutRequest): Promise<CheckoutSession> {
    return {
      providerRef: `mock_${req.paymentId.slice(0, 8)}`,
      checkoutUrl: `/pay/${req.paymentId}`,
    };
  }

  sign(rawBody: string): string {
    return hmacSha256(env.PAYMENT_WEBHOOK_SECRET, rawBody);
  }

  parseWebhook(rawBody: string, headers: Record<string, string | string[] | undefined>): WebhookEvent {
    const signature = headers[MOCK_SIGNATURE_HEADER];
    if (typeof signature !== 'string' || !safeEqual(signature, this.sign(rawBody))) {
      throw new Error('invalid_signature');
    }
    const body = JSON.parse(rawBody) as WebhookEvent;
    if (!body.paymentId || !['succeeded', 'failed'].includes(body.status)) {
      throw new Error('invalid_payload');
    }
    return body;
  }
}

export const paymentProvider = new MockPaymentProvider();
