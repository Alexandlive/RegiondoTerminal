/**
 * Regiondo POS — WebView shell that bridges the web app and native Stripe Terminal.
 *
 * First screen: Regiondo POS login (`getRegiondoPosUri()` — see `config/regiondoUrls.ts`).
 * After login, Regiondo keeps you in the WebView for POS, checkout, and bookings.
 *
 * @format
 */

import React, { useCallback, useEffect, useRef } from 'react';
import { StatusBar, StyleSheet, useColorScheme, View } from 'react-native';
import WebView, { WebViewMessageEvent } from 'react-native-webview';
import { StripeTerminalProvider } from '@stripe/stripe-terminal-react-native';
import {
  type NativeToWebMessage,
  TERMINAL_USER_AGENT_SUFFIX,
  TERMINAL_WINDOW_FLAG,
  WEB_TO_NATIVE_ACTION,
} from './bridgeContract';
import { validateStartPaymentPayload } from './bridgeValidation';
import { isMockEnvironment } from './config/environment';
import { getRegiondoPosUri } from './config/regiondoUrls';
import { isUrlAllowedForWebView } from './config/webViewAllowlist';
import { useRegiondoTerminalPayment } from './useRegiondoTerminalPayment';
import { fetchConnectionToken } from './terminalConfig';

/** Stripe Terminal SDK: verbose logs in development only. */
const TERMINAL_LOG_LEVEL = __DEV__ ? 'verbose' : 'none';

/** Early flag for web: `if (window.__REGIONDO_TERMINAL_APP__) { ... }` */
const INJECT_TERMINAL_MARKER = `
(function () {
  try {
    window.${TERMINAL_WINDOW_FLAG} = '1';
  } catch (e) {}
})();
true;
`;

function PosApp() {
  const isDarkMode = useColorScheme() === 'dark';
  const webviewRef = useRef<WebView>(null);
  const paymentBusy = useRef(false);

  const postToWeb = useCallback((payload: NativeToWebMessage) => {
    webviewRef.current?.postMessage(JSON.stringify(payload));
  }, []);

  const { runStartPayment, initialize } = useRegiondoTerminalPayment(postToWeb);

  useEffect(() => {
    if (isMockEnvironment()) {
      return;
    }
    void initialize();
  }, [initialize]);

  const handleMessageFromWeb = useCallback(
    (event: WebViewMessageEvent) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(event.nativeEvent.data);
      } catch {
        return;
      }
      if (!parsed || typeof parsed !== 'object') {
        return;
      }
      const data = parsed as Record<string, unknown>;
      if (data.action !== WEB_TO_NATIVE_ACTION.START_PAYMENT) {
        return;
      }

      const validation = validateStartPaymentPayload(data);
      if (!validation.ok) {
        postToWeb({ status: 'ERROR', message: validation.reason });
        return;
      }

      if (paymentBusy.current) {
        postToWeb({ status: 'ERROR', message: 'Payment already in progress.' });
        return;
      }

      paymentBusy.current = true;
      void runStartPayment(validation.payload).finally(() => {
        paymentBusy.current = false;
      });
    },
    [postToWeb, runStartPayment],
  );

  const onShouldStartLoadWithRequest = useCallback((request: { url: string }) => {
    return isUrlAllowedForWebView(request.url);
  }, []);

  return (
    <View style={styles.container}>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <WebView
        ref={webviewRef}
        source={{ uri: getRegiondoPosUri() }}
        onMessage={handleMessageFromWeb}
        onShouldStartLoadWithRequest={onShouldStartLoadWithRequest}
        style={styles.webview}
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        applicationNameForUserAgent={TERMINAL_USER_AGENT_SUFFIX}
        injectedJavaScriptBeforeContentLoaded={INJECT_TERMINAL_MARKER}
      />
    </View>
  );
}

function App() {
  return (
    <StripeTerminalProvider
      logLevel={TERMINAL_LOG_LEVEL}
      tokenProvider={fetchConnectionToken}
    >
      <PosApp />
    </StripeTerminalProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  webview: {
    flex: 1,
  },
});

export default App;
