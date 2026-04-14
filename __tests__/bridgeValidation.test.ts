/**
 * @format
 */

import { WEB_TO_NATIVE_ACTION } from '../bridgeContract';
import {
  isUnresolvedLocationId,
  validateStartPaymentPayload,
} from '../bridgeValidation';

describe('validateStartPaymentPayload', () => {
  it('accepts clientSecret', () => {
    const r = validateStartPaymentPayload({
      action: WEB_TO_NATIVE_ACTION.START_PAYMENT,
      clientSecret: 'pi_xxx_secret_yyy',
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect('clientSecret' in r.payload).toBe(true);
    }
  });

  it('accepts amount + currency', () => {
    const r = validateStartPaymentPayload({
      action: WEB_TO_NATIVE_ACTION.START_PAYMENT,
      amount: 1099,
      currency: 'EUR',
    });
    expect(r.ok).toBe(true);
    if (r.ok && 'amount' in r.payload) {
      expect(r.payload.amount).toBe(1099);
      expect(r.payload.currency).toBe('eur');
    }
  });

  it('rejects non-integer amount', () => {
    const r = validateStartPaymentPayload({
      action: WEB_TO_NATIVE_ACTION.START_PAYMENT,
      amount: 10.5,
    });
    expect(r.ok).toBe(false);
  });

  it('rejects missing amount and clientSecret', () => {
    const r = validateStartPaymentPayload({
      action: WEB_TO_NATIVE_ACTION.START_PAYMENT,
    });
    expect(r.ok).toBe(false);
  });
});

describe('isUnresolvedLocationId', () => {
  it('detects placeholder ids', () => {
    expect(isUnresolvedLocationId('tml_REPLACE_WITH_NEXT')).toBe(true);
    expect(isUnresolvedLocationId('tml_YOUR_NEXT_STRIPE_LOCATION_ID')).toBe(
      true,
    );
    expect(isUnresolvedLocationId('tml_abc123real')).toBe(false);
  });
});
