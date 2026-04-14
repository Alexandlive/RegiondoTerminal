/**
 * Validates bridge messages before executing native payment logic.
 */

import { WEB_TO_NATIVE_ACTION } from './bridgeContract';

export type ValidatedStartPayment =
  | {
      action: typeof WEB_TO_NATIVE_ACTION.START_PAYMENT;
      clientSecret: string;
    }
  | {
      action: typeof WEB_TO_NATIVE_ACTION.START_PAYMENT;
      amount: number;
      currency: string;
    };

export type StartPaymentValidationResult =
  | { ok: true; payload: ValidatedStartPayment }
  | { ok: false; reason: string };

export function isUnresolvedLocationId(id: string): boolean {
  const t = id.trim();
  if (!t) {
    return true;
  }
  if (t.startsWith('tml_REPLACE')) {
    return true;
  }
  if (t.includes('YOUR_') && t.startsWith('tml_')) {
    return true;
  }
  return false;
}

/**
 * Validates a parsed `START_PAYMENT` payload object (not raw JSON).
 */
export function validateStartPaymentPayload(
  o: Record<string, unknown>,
): StartPaymentValidationResult {
  if (o.action !== WEB_TO_NATIVE_ACTION.START_PAYMENT) {
    return { ok: false, reason: 'Unsupported action' };
  }

  if (typeof o.clientSecret === 'string' && o.clientSecret.trim().length > 0) {
    return {
      ok: true,
      payload: {
        action: WEB_TO_NATIVE_ACTION.START_PAYMENT,
        clientSecret: o.clientSecret.trim(),
      },
    };
  }

  if (typeof o.amount === 'number' && Number.isFinite(o.amount)) {
    if (!Number.isInteger(o.amount)) {
      return { ok: false, reason: 'amount must be an integer (minor units)' };
    }
    if (o.amount <= 0) {
      return { ok: false, reason: 'amount must be positive' };
    }
    const currency =
      typeof o.currency === 'string' && o.currency.trim().length > 0
        ? o.currency.trim().toLowerCase()
        : 'eur';
    return {
      ok: true,
      payload: {
        action: WEB_TO_NATIVE_ACTION.START_PAYMENT,
        amount: o.amount,
        currency,
      },
    };
  }

  return {
    ok: false,
    reason: 'Provide clientSecret or a positive integer amount (minor units)',
  };
}
