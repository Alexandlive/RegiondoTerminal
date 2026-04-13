# Regiondo Terminal — Integration guide for developers

This document explains what must change **outside** this React Native wrapper—in **Regiondo Checkout (web)**, in the **Stripe Dashboard/API**, and for **Stripe Terminal**—so staff can run checkout in the WebView and take **card-present** payments on a **Stripe Reader S700** (and test the same flow on an emulator with a simulated reader).

Keep the **message contract** in `bridgeContract.ts` aligned with the web app.

---

## Questions to answer before you integrate

Ask Product / Stripe / Regiondo backend owners:

1. **Checkout codebase** — Where is POS/checkout implemented (repo, framework)? Who ships front-end changes?
2. **PaymentIntent ownership** — Will **Regiondo’s backend** create `PaymentIntent`s (recommended) and pass **`clientSecret`** to the web app, or should the **Terminal app** create them on-device via `createPaymentIntent`? (Compliance and S700 constraints may force the first option.)
3. **Stripe Connect** — Do you use Connect / destination charges? Terminal and your token backend must use the **same Stripe account** model as online payments.
4. **S700 “Apps on Devices”** — Is your Stripe account enabled for **Apps on Devices** on the S700? If yes, confirm whether you must use Stripe’s **device token provider** instead of your own HTTPS connection-token endpoint (see Stripe’s current docs).
5. **Environments** — Staging vs production URLs for POS and for the connection-token API.

---

## 1. Regiondo Checkout (web application)

The wrapper loads your **existing mobile web POS** in a full-screen WebView. You **do not** duplicate checkout in Kotlin/Java; you **adapt** the web checkout when it runs inside the app.

### 1.1 Detect the Terminal wrapper

Use at least one of:

| Method | Details |
|--------|--------|
| **User-Agent** | The app appends `Regiondo-Terminal-S700-App/1.0` (see `TERMINAL_USER_AGENT_SUFFIX` in `bridgeContract.ts`). Check `navigator.userAgent.includes('Regiondo-Terminal-S700-App')` (or similar). |
| **Window flag** | Early in page life, `window.__REGIONDO_TERMINAL_APP__` is set by injected script (`TERMINAL_WINDOW_FLAG`). Check `typeof window.__REGIONDO_TERMINAL_APP__ !== 'undefined'`. |

Use this to branch UI and payment logic only in the wrapper, not for normal browsers.

### 1.2 Adapt the UI

When the wrapper is detected:

- **Hide** the standard **online** card form (PAN entry) if it does not apply on a reader-only flow.
- **Show** a primary action such as **“Pay with card terminal”** / **“Pay on device”** that starts the native flow.

Copy and error handling should reflect that payment happens on the **Stripe Terminal** reader, not in the browser form.

### 1.3 Send checkout data to native (web → app)

From JavaScript, only when `window.ReactNativeWebView` exists (react-native-webview):

```text
window.ReactNativeWebView.postMessage(JSON.stringify(payload))
```

**Payload shape** (must match `WebToNativeMessage` in `bridgeContract.ts`):

| Field | Required | Description |
|-------|----------|-------------|
| `action` | Yes | Use `"START_PAYMENT"` (`WEB_TO_NATIVE_ACTION.START_PAYMENT`). |
| `amount` | If no `clientSecret` | Integer in **minor units** (e.g. cents). |
| `currency` | Optional | Lowercase ISO 4217; native default is `eur`. |
| `clientSecret` | Optional | If Regiondo’s backend already created a `PaymentIntent` for Terminal, pass **`pi_..._secret_...`** so the app calls `retrievePaymentIntent` instead of `createPaymentIntent`. |

### 1.4 Receive the result (app → web)

The native app posts a **JSON string** back (`NativeToWebMessage`):

- **Success:** `{ "status": "SUCCESS", "paymentIntentId": "pi_..." }`
- **Error:** `{ "status": "ERROR", "message": "..." }`

Listen in the page for the message channel your `react-native-webview` version uses (commonly `window.addEventListener('message', ...)` and/or `document.addEventListener('message', ...)` on Android). Parse `event.data` as JSON and branch on `status`.

Then continue your normal flow: **thank-you page**, **receipt**, **booking confirmation**, etc.

### 1.5 Backend alignment (Regiondo servers)

Regardless of UI, you usually need:

- **Authentication / session** — Cookies and storage work if the WebView is configured for them (see `App.tsx` WebView props). Deep links and SSO may need extra checks.
- **PaymentIntent for Terminal** — If the web sends **`clientSecret`**, Regiondo’s backend must create a `PaymentIntent` suitable for **card_present** / Terminal (correct capture method, currency, amount). Follow Stripe’s guidance for **Terminal online payments** vs **in-person** flows.
- **Idempotency and reconciliation** — Store `paymentIntentId` from the success message and reconcile with Stripe webhooks as you do for online payments.

---

## 2. Stripe (Dashboard and server-side API)

Work happens in the **Stripe Dashboard** and on a **small backend** that holds your **secret key** (never put the secret key in the React Native app or in public web JS).

### 2.1 Enable Terminal

In the Stripe Dashboard (Test mode first):

- Ensure **Terminal** is available for your account and **readers** can be registered (or simulated) as documented by Stripe.

### 2.2 Locations (Terminal)

- **Terminal → Locations** (or equivalent): create at least one **Location** for your physical / staging context.
- Copy the **Location ID** (`tml_...`). The React Native app uses it for **simulated internet reader** and many real reader flows (`terminalConfig.ts` / `getTerminalLocationIdForEnv()`).

### 2.3 Connection tokens (mandatory for real Terminal SDK)

The mobile **Stripe Terminal SDK** must obtain **connection tokens** from your server. Your server:

1. Uses the Stripe API (secret key) to create a **connection token** for Terminal.
2. Exposes an HTTPS endpoint the app can `POST` to.
3. Returns JSON like `{ "secret": "<terminal_connection_token>" }` (see `fetchConnectionToken` in `terminalConfig.ts`).

Official pattern: [Stripe Terminal: Connection tokens](https://docs.stripe.com/terminal/payments/setup-integration) (method names may vary by SDK version; your backend team implements the server part).

Set **`TERMINAL_CONNECTION_TOKEN_URL`** (per environment in `terminalConfig.ts`) to that endpoint when you leave **mock** mode (`config/environment.ts`).

### 2.4 API keys and modes

- Use **test** keys for staging; **live** keys only for production.
- **Publishable** key may be used on web; **secret** key only on the connection-token server (and any server that creates PaymentIntents).

### 2.5 Webhooks (recommended)

- Configure **webhooks** for `payment_intent.succeeded`, failures, etc., on the same Stripe account that owns the Terminal payments—same as for online checkout—so Regiondo’s backend stays the source of truth for order state.

---

## 3. Stripe Terminal (SDK, readers, S700)

### 3.1 This React Native app

- Uses **`@stripe/stripe-terminal-react-native`** and `StripeTerminalProvider` with **`tokenProvider: fetchConnectionToken`** (see `App.tsx`).
- **Mock environment** (`ACTIVE_APP_ENVIRONMENT === 'mock'` in `config/environment.ts`): no real Stripe init; fake success for bridge testing.
- **Next / production**: calls **`initialize()`**, connects a **simulated internet** reader via `easyConnect` when needed, then **`retrievePaymentIntent` / `createPaymentIntent`**, **`collectPaymentMethod`**, **`processPaymentIntent`**.

### 3.2 Simulated vs hardware

- **Emulator / dev:** Use **simulated** reader and Stripe **test** mode (see Stripe’s React Native Terminal docs).
- **S700 hardware:** Register the reader to your **Location**, use **test** cards in test mode, then **live** rollout per Stripe.

### 3.3 Stripe Reader S700 and “Apps on Devices”

The S700 is an Android-based reader. **Apps on Devices** lets your APK run full-screen on the reader. That involves:

- Building a **release APK** of this app.
- Uploading / assigning it in the Stripe Dashboard per Stripe’s **Apps on Devices** process.
- Possibly using a **different connection-token path** (e.g. device-provided tokens) once Stripe enables your account—see comments in `terminalConfig.ts` and current Stripe documentation.

Coordinate with Stripe support if your dashboard does not show the expected Terminal / Apps on Devices options.

### 3.4 Operational checklist

- [ ] Test **connection token** endpoint returns `secret` and works from a device/emulator.
- [ ] **Location ID** set for non-mock environments.
- [ ] End-to-end: web sends `START_PAYMENT` → native completes Terminal flow → web receives `SUCCESS` and order pipeline runs.

---

## 4. Configuration in *this* repository

| What | Where |
|------|--------|
| Environment (mock / next / production) | `config/environment.ts` |
| POS URL per environment | `config/regiondoUrls.ts` |
| Connection token URL + Location IDs | `terminalConfig.ts` |
| Mock bridge timing / fake PI id | `config/terminalMocks.ts` |
| Web ↔ native JSON contract | `bridgeContract.ts` |
| WebView + Terminal flow | `App.tsx` |

After changing environments, rebuild the app; `ACTIVE_APP_ENVIRONMENT` is compile-time in TS.

---

## 5. Suggested validation order

1. **Mock** — Prove WebView loads, login works, and **START_PAYMENT** → **SUCCESS** with fake `paymentIntentId` (no Stripe backend).
2. **Next** — Wire **connection token** + **Location**, simulated reader, real `PaymentIntent` path with **test** keys.
3. **S700** — APK via Stripe, physical reader, then **production** keys and URLs.

---

## References (external)

- [Stripe Terminal](https://docs.stripe.com/terminal) — overview, readers, integration.
- [Stripe Terminal: React Native](https://docs.stripe.com/terminal/payments/setup-sdk?terminal-sdk-platform=react-native) — SDK setup.
- [react-native-webview](https://github.com/react-native-webview/react-native-webview) — `postMessage` and WebView behavior.

---

*Document version: aligned with `bridgeContract.ts` and `config/*` in this repo. Update this file when the contract or env layout changes.*
