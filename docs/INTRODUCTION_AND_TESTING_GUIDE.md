# Regiondo Terminal — Introduction, rewrite plan, and Android Studio testing

This guide summarizes the **project goal**, a practical **plan to evolve or rewrite** the app, and **how to build and test it** using **Android Studio** and the command line. It builds on lessons from bringing the app up on a developer machine (Gradle, SDK path, emulator, Metro).

For **Stripe / Regiondo web integration details**, see [`DEVELOPER_INTEGRATION.md`](./DEVELOPER_INTEGRATION.md).

---

## 1. Introduction — what this app is

| Item | Description |
|------|-------------|
| **Purpose** | A **thin React Native shell** that shows Regiondo’s **web POS** in a full-screen **WebView** and talks to **Stripe Terminal** for in-person payments (e.g. **Stripe Reader S700** via “Apps on Devices”). |
| **Why not full native checkout?** | Regiondo already has a **mobile web** POS; rebuilding checkout in Kotlin would duplicate work. The WebView reuses that UI. |
| **Native role** | Host the WebView, bridge **`postMessage`** to Stripe Terminal SDK (`collect` / `process` payment), return **SUCCESS** / **ERROR** to the page. |
| **Key files** | `App.tsx` (WebView + flow), `bridgeContract.ts` (JSON contract), `config/environment.ts` (mock / next / production), `terminalConfig.ts` (connection token URL, Location id), `config/regiondoUrls.ts` (POS URLs). |

**“Rewrite”** in this context usually means: **change the web checkout**, **adjust the bridge contract**, **swap Stripe config**, or **refactor native code** — not necessarily throwing away the architecture.

---

## 2. Plan — phases to evolve or rewrite the app

### Phase A — Stabilize local build and run (prerequisite)

1. **Android SDK** lives outside the repo — typically `~/Library/Android/sdk` on macOS.  
   - `android/local.properties` must contain **`sdk.dir=/path/to/Android/sdk`**, **not** `sdk.dir=.../RegiondoTerminal/android`.  
   - Never install the full SDK *inside* the `android/` project folder.
2. **Gradle**: this project uses the **Gradle wrapper** in `android/gradle/wrapper/`. Use a **Gradle 8.11.x** line compatible with React Native **0.85** and Android Gradle Plugin **8.12** (avoid mismatches that cause `JvmVendorSpec` / toolchain errors with Gradle 9.x).
3. **PATH**: `adb` and `emulator` must be on your shell `PATH` (`platform-tools` and `emulator` under `ANDROID_HOME`). The repo includes **Cursor** terminal hints in `.vscode/settings.json` (macOS); add the same exports to `~/.zshrc` for **Terminal.app**.

### Phase B — Bridge and environments (code rewrite targets)

| Goal | Where to work |
|------|----------------|
| Change **web ↔ native messages** | `bridgeContract.ts` + `App.tsx` (`onMessage`, `postToWeb`) — keep web and native in sync. |
| **Mock** vs **real Stripe** | `config/environment.ts` (`ACTIVE_APP_ENVIRONMENT`), `terminalConfig.ts`, `config/terminalMocks.ts`. |
| **Different POS URLs** per stage | `config/regiondoUrls.ts`. |
| **Stricter WebView security** | `config/webViewAllowlist.ts` (`isUrlAllowedForWebView`) + `onShouldStartLoadWithRequest` in `App.tsx`. Extend `TRUSTED_EXTRA_HOSTS` if login or 3DS uses another domain. |
| **Bridge validation** | `bridgeValidation.ts` — invalid `START_PAYMENT` payloads return `ERROR` to the web app. |
| **Payment logic** | `useRegiondoTerminalPayment.ts` — Terminal collect/process flow (keeps `App.tsx` thin). |

### Phase C — Regiondo web and backend

- Implement **UA / `window` flag** detection, **“Pay on terminal”** UI, **`ReactNativeWebView.postMessage`**, and **listeners** for native replies — see `DEVELOPER_INTEGRATION.md`.
- Provide a **connection token** HTTPS endpoint for non-mock environments.

### Phase D — Hardware and release

- **Emulator / simulated reader** for dev; **physical reader** and **Stripe Dashboard** (Apps on Devices, APK upload) for production validation.

---

## 3. Introduction guide — daily development workflow

### 3.1 Prerequisites

- **Node.js** (see `package.json` `engines`).
- **Android Studio** (current channel) with **Android SDK**, **Platform Tools**, and at least one **Virtual Device (AVD)**.
- **JDK**: Android Studio’s bundled **JBR** is fine; align Gradle JDK in **Android Studio → Settings → Build, Execution, Deployment → Build Tools → Gradle** if builds fail on toolchain.

### 3.2 Clone and install

```bash
cd /path/to/RegiondoTerminal
npm install
```

### 3.3 Two ways to run the app

**Option 1 — Recommended for React Native (Metro + CLI)**

1. **Android Studio**: open **Device Manager**, start your **emulator** (wait for home screen).  
2. **Terminal 1** (project root):

   ```bash
   cd /path/to/RegiondoTerminal
   npm start
   ```

   If **port 8081 is busy** (`EADDRINUSE`), either use the existing Metro process or free the port (see section 5).

3. **Terminal 2**:

   ```bash
   cd /path/to/RegiondoTerminal
   npm run android
   ```

This installs **debug** build on the emulator and connects to Metro.

**Option 2 — Android Studio–centric**

1. **File → Open** → select the **`android`** folder inside the repo (`RegiondoTerminal/android`), **not** random subfolders like `android/emulator/lib`.  
2. Wait for **Gradle sync** to succeed.  
3. Select the **`app`** run configuration and your **emulator**, then **Run**.  
4. For **JavaScript** in development you still need **Metro** (`npm start`) in most setups.

### 3.4 Automated tests (not on the emulator)

```bash
npm test
```

Runs **Jest** in Node; it does **not** launch Android. Use it for quick regression after refactors.

### 3.5 Manual functional test on the emulator

- With **`ACTIVE_APP_ENVIRONMENT === 'mock'`** (default in `config/environment.ts`), **Stripe** is not initialized; **`START_PAYMENT`** returns a **fake success** after a short delay.  
- The **WebView** must **send** `postMessage` from the Regiondo page; browsing alone does not test the bridge.

---

## 4. Using Android Studio for testing (checklist)

| Step | Action |
|------|--------|
| 1 | Install/update **Android Studio** and **SDK** (SDK Manager). |
| 2 | **Device Manager** → create/start a **Pixel**-class AVD (API level compatible with `compileSdk` in `android/build.gradle`). |
| 3 | **Open project** → `RegiondoTerminal/android` if you want Gradle integration and **Run** from the toolbar. |
| 4 | Confirm **Gradle JDK** and **SDK path** in Settings if sync fails. |
| 5 | **Run** the **app** module on the selected emulator **or** use **`npm run android`** from the **repo root** with Metro running. |
| 6 | Use **Logcat** (filter by app package `com.regiondoterminal`) to debug native/WebView issues. |

**Note:** `npm test` does not use Android Studio’s test runner for this project; Studio is for **emulator management**, **Gradle sync**, **Logcat**, and optional **Run**.

---

## 5. Troubleshooting (from real setup issues)

| Symptom | What to check |
|---------|----------------|
| **`adb: command not found`** | Add `$ANDROID_HOME/platform-tools` to `PATH`; set `ANDROID_HOME` to your SDK root. Reload terminal. |
| **`No emulators found`** | Start an AVD from Device Manager; ensure `emulator` is on `PATH`. |
| **`EADDRINUSE` on 8081** | Another Metro is running; kill the old process or reuse it and only run `npm run android`. |
| **`JvmVendorSpec` / `IBM_SEMERU` / Gradle toolchain** | Gradle **9.x** vs **AGP 8.12** mismatch; use **Gradle 8.11.x** via `gradle-wrapper.properties` (as in this repo). |
| **`sdk.dir` points inside `android/`** | Wrong — SDK must not be installed inside the project; fix `local.properties` and remove stray `platform-tools`, `emulator`, `system-images` folders from under `android/` if they were copied there. |
| **Gradle download timeout** | Increase `networkTimeout` in `gradle-wrapper.properties` or retry when the network is stable. |
| **App not visible on emulator** | You only ran `npm test` — run **`npm run android`** (and Metro) or **Run app** from Studio. |

---

## 6. Git and GitHub

- **`git push`** needs authentication (**PAT** over HTTPS or **SSH**). Do not paste tokens into chat.  
- Remote example: `https://github.com/USER/RegiondoTerminal.git`.

---

## 7. Quick reference — commands

```bash
# Dependencies
npm install

# JS unit tests (local machine, no emulator)
npm test

# Metro (leave running)
npm start

# Build and install on connected emulator / device (from repo root)
npm run android

# Optional: diagnose environment
npx react-native doctor
```

---

## 8. Where to read next

| Document | Content |
|----------|---------|
| [`DEVELOPER_INTEGRATION.md`](./DEVELOPER_INTEGRATION.md) | Regiondo web, Stripe Dashboard, Terminal, connection tokens, S700 |
| [`bridgeContract.ts`](../bridgeContract.ts) | Exact `postMessage` JSON types |
| [`config/environment.ts`](../config/environment.ts) | `mock` / `next` / `production` |

---

*This guide reflects the intended architecture and common pitfalls when rewriting or testing Regiondo Terminal with Android Studio.*
