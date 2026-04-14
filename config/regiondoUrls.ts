import type { AppEnvironment } from './environment';
import { ACTIVE_APP_ENVIRONMENT } from './environment';

/**
 * Regiondo does not expose a “POS-only” deep URL: staff open POS through the
 * account/POS login flow. The WebView starts here so you can sign in, then use
 * POS / checkout / booking in the same session.
 *
 * Override `REGIONDO_POS_URLS_BY_ENV.next` only if Regiondo gives you a
 * separate staging login URL.
 */
export const REGIONDO_POS_LOGIN_URL =
  'https://login.regiondo.com/?_locale=en-GB';

/** Exported for WebView allowlist — keep in sync with POS entry URLs. */
export const REGIONDO_POS_URLS_BY_ENV: Record<AppEnvironment, string> = {
  mock: REGIONDO_POS_LOGIN_URL,
  next: REGIONDO_POS_LOGIN_URL,
  production: REGIONDO_POS_LOGIN_URL,
};

/** Initial WebView URL: Regiondo POS login (then in-app navigation to checkout/booking). */
export function getRegiondoPosUri(): string {
  return REGIONDO_POS_URLS_BY_ENV[ACTIVE_APP_ENVIRONMENT];
}
