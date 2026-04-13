/**
 * Fake values used only when `ACTIVE_APP_ENVIRONMENT === 'mock'`.
 * They are not valid Stripe IDs — the mock path never talks to Stripe.
 *
 * For real Terminal tests, switch environment to `next` and use Dashboard values
 * in `terminalConfig.ts` instead.
 */

/** Shown in the WebView success payload when testing the bridge without Stripe. */
export const MOCK_SUCCESS_PAYMENT_INTENT_ID =
  'pi_3MockRegiondoBridgeTest0001Success';

/** Artificial delay (ms) before posting SUCCESS — simulates reader latency. */
export const MOCK_PAYMENT_SUCCESS_DELAY_MS = 600;
