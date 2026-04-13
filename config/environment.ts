/**
 * Active deployment / test target for the wrapper app.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * `mock` — Bridge & WebView only (recommended for first integration tests)
 *   • No Stripe Terminal `initialize()` — no connection token or reader required.
 *   • `START_PAYMENT` resolves after a short delay with a fake `paymentIntentId`.
 *   • Use this to verify `postMessage` / UA / session in the WebView with zero backend.
 *
 * `next` — “Next” staging environment (Stripe test mode + staging Regiondo URL)
 *   • Set real values in `terminalConfig.ts` (connection token URL, Location id).
 *   • Point `getRegiondoPosUri()` in `regiondoUrls.ts` at your staging POS URL.
 *   • Run on emulator or device with your Stripe test connection-token backend.
 *
 * `production` — Live stack (release builds, real keys, S700 deployment pipeline).
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * Change only the constant below to switch environments.
 */
export type AppEnvironment = 'mock' | 'next' | 'production';

/** Toggle this when moving from local bridge tests → staging → live. */
export const ACTIVE_APP_ENVIRONMENT: AppEnvironment = 'mock';

export function isMockEnvironment(): boolean {
  return ACTIVE_APP_ENVIRONMENT === 'mock';
}

export function isNextEnvironment(): boolean {
  return ACTIVE_APP_ENVIRONMENT === 'next';
}
