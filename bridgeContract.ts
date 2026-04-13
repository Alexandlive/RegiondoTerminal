/**
 * Frozen web ↔ native bridge for the Regiondo Terminal WebView shell.
 * Keep this file in sync with the Regiondo web POS (postMessage payloads).
 */

/** Appended to the system WebView user agent so the web app can detect the wrapper. */
export const TERMINAL_USER_AGENT_SUFFIX = 'Regiondo-Terminal-S700-App/1.0';

/** Set on `window` by injected script; optional detection alongside user agent. */
export const TERMINAL_WINDOW_FLAG = '__REGIONDO_TERMINAL_APP__';

export const WEB_TO_NATIVE_ACTION = {
  START_PAYMENT: 'START_PAYMENT',
} as const;

/**
 * Web → native (`window.ReactNativeWebView.postMessage(JSON.stringify(...))`).
 */
export type WebToNativeMessage =
  | {
      action: typeof WEB_TO_NATIVE_ACTION.START_PAYMENT;
      /** Minor currency units (e.g. cents). Required unless `clientSecret` is set. */
      amount?: number;
      /** Lowercase ISO 4217 (default in native: `eur`). */
      currency?: string;
      /** Use PaymentIntent created on your backend (retrieve on device). */
      clientSecret?: string;
    }
  | {
      action: string;
      [key: string]: unknown;
    };

/**
 * Native → web (via `WebView.postMessage`; page listens with `window`/`document` `message`).
 */
export type NativeToWebMessage =
  | {
      status: 'SUCCESS';
      paymentIntentId: string;
    }
  | {
      status: 'ERROR';
      message: string;
    };
