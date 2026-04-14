/**
 * Stripe Terminal — connection token URL and reader location.
 *
 * In `mock` environment (`config/environment.ts`), these are ignored for payments
 * because the app skips Stripe `initialize()` and simulates SUCCESS — but you should
 * still fill `next` / `production` values before switching environment.
 *
 * Stripe Reader S700 (Apps on Devices): production may use Stripe’s Apps-on-Devices
 * token flow instead of your own HTTPS `connection_token` endpoint. Confirm with
 * Stripe’s S700 + React Native Terminal guide; you may swap `tokenProvider` in
 * App.tsx when your account is enabled.
 */

import type { AppEnvironment } from './config/environment';
import { ACTIVE_APP_ENVIRONMENT, isMockEnvironment } from './config/environment';

/**
 * POST JSON body response must be `{ "secret": "<terminal_connection_token>" }`.
 * Not used when `ACTIVE_APP_ENVIRONMENT === 'mock'` (no `initialize()`).
 */
const TERMINAL_CONNECTION_TOKEN_URL_BY_ENV: Record<AppEnvironment, string> = {
  // Unused in mock — kept for documentation / copy-paste into `next`.
  mock: 'https://example.com/connection_token_not_used_in_mock_env',

  // TODO(next): Your staging API that creates Terminal connection tokens (Stripe test keys).
  next: 'https://YOUR-STAGING-API.example.com/connection_token',

  // TODO(production): Production connection-token endpoint.
  production: 'https://YOUR-PRODUCTION-API.example.com/connection_token',
};

/**
 * Stripe Dashboard → Terminal → Locations — id like `tml_xxx`.
 * Mock env does not use this; set real ids before `next` / `production`.
 */
const TERMINAL_LOCATION_ID_BY_ENV: Record<AppEnvironment, string> = {
  mock: 'tml_mock_not_used_when_bridge_is_mocked',

  // TODO(next): Paste test-mode Location id for emulator / simulated reader.
  next: 'tml_REPLACE_WITH_NEXT_STRIPE_LOCATION_ID',

  // TODO(production): Live location id.
  production: 'tml_REPLACE_WITH_PRODUCTION_LOCATION_ID',
};

export function getTerminalConnectionTokenUrl(): string {
  return TERMINAL_CONNECTION_TOKEN_URL_BY_ENV[ACTIVE_APP_ENVIRONMENT];
}

export function getTerminalLocationIdForEnv(): string {
  return TERMINAL_LOCATION_ID_BY_ENV[ACTIVE_APP_ENVIRONMENT];
}

export async function fetchConnectionToken(): Promise<string> {
  // If anything calls this in mock (e.g. future code path), avoid hitting the network.
  if (isMockEnvironment()) {
    throw new Error(
      'fetchConnectionToken: mock environment should not initialize Stripe Terminal. ' +
        'Keep ACTIVE_APP_ENVIRONMENT as mock or fix call sites.',
    );
  }

  const url = getTerminalConnectionTokenUrl();
  const controller = new AbortController();
  const timeoutMs = 30_000;
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      signal: controller.signal,
    });
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') {
      throw new Error(`Connection token request timed out after ${timeoutMs}ms`);
    }
    throw e;
  } finally {
    clearTimeout(timeoutId);
  }

  if (!response.ok) {
    throw new Error(
      `Connection token HTTP ${response.status}: ${response.statusText}`,
    );
  }

  const body = (await response.json()) as { secret?: string };
  if (typeof body.secret !== 'string' || !body.secret.length) {
    throw new Error('Connection token response missing "secret" string');
  }

  return body.secret;
}
