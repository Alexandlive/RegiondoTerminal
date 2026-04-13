/**
 * Regiondo POS — WebView shell that bridges the web app and native Stripe Terminal.
 *
 * @format
 */

import React, { useCallback, useEffect, useRef } from 'react';
import { StatusBar, StyleSheet, useColorScheme, View } from 'react-native';
import WebView, { WebViewMessageEvent } from 'react-native-webview';
import {
  StripeTerminalProvider,
  useStripeTerminal,
} from '@stripe/stripe-terminal-react-native';
import {
  type NativeToWebMessage,
  type WebToNativeMessage,
  TERMINAL_USER_AGENT_SUFFIX,
  TERMINAL_WINDOW_FLAG,
  WEB_TO_NATIVE_ACTION,
} from './bridgeContract';
import { isMockEnvironment } from './config/environment';
import {
  MOCK_PAYMENT_SUCCESS_DELAY_MS,
  MOCK_SUCCESS_PAYMENT_INTENT_ID,
} from './config/terminalMocks';
import { getRegiondoPosUri } from './config/regiondoUrls';
import {
  fetchConnectionToken,
  getTerminalLocationIdForEnv,
} from './terminalConfig';

/** Early flag for web: `if (window.__REGIONDO_TERMINAL_APP__) { ... }` */
const INJECT_TERMINAL_MARKER = `
(function () {
  try {
    window.${TERMINAL_WINDOW_FLAG} = '1';
  } catch (e) {}
})();
true;
`;

function stripeErrorMessage(err: unknown): string {
  if (err && typeof err === 'object' && 'message' in err) {
    const m = (err as { message?: unknown }).message;
    if (typeof m === 'string' && m.length) {
      return m;
    }
  }
  return 'Stripe Terminal error';
}

function PosApp() {
  const isDarkMode = useColorScheme() === 'dark';
  const webviewRef = useRef<WebView>(null);
  const paymentBusy = useRef(false);

  const {
    initialize,
    easyConnect,
    getConnectedReader,
    createPaymentIntent,
    retrievePaymentIntent,
    collectPaymentMethod,
    processPaymentIntent,
  } = useStripeTerminal();

  useEffect(() => {
    // Mock env: no Stripe connection token / reader — only WebView + bridge (see config/environment.ts).
    if (isMockEnvironment()) {
      return;
    }
    void initialize();
  }, [initialize]);

  const postToWeb = useCallback((payload: NativeToWebMessage) => {
    webviewRef.current?.postMessage(JSON.stringify(payload));
  }, []);

  const runStartPayment = useCallback(
    async (data: WebToNativeMessage) => {
      if (isMockEnvironment()) {
        await new Promise<void>((resolve) =>
          setTimeout(() => resolve(), MOCK_PAYMENT_SUCCESS_DELAY_MS),
        );
        postToWeb({
          status: 'SUCCESS',
          paymentIntentId: MOCK_SUCCESS_PAYMENT_INTENT_ID,
        });
        return;
      }

      const locationId = getTerminalLocationIdForEnv();
      let reader = await getConnectedReader();
      if (!reader) {
        if (!locationId || locationId.startsWith('tml_REPLACE')) {
          postToWeb({
            status: 'ERROR',
            message:
              'No reader connected. Set a real Location id in terminalConfig.ts (next/production) and use a simulated or paired reader.',
          });
          return;
        }

        const connectResult = await easyConnect({
          discoveryMethod: 'internet',
          simulated: true,
          locationId,
        });

        if (connectResult.error) {
          postToWeb({
            status: 'ERROR',
            message: stripeErrorMessage(connectResult.error),
          });
          return;
        }
        reader = connectResult.reader;
      }

      if (!reader) {
        postToWeb({ status: 'ERROR', message: 'Could not connect a reader.' });
        return;
      }

      let paymentIntentResult;
      if (
        typeof data.clientSecret === 'string' &&
        data.clientSecret.length > 0
      ) {
        paymentIntentResult = await retrievePaymentIntent(data.clientSecret);
      } else {
        const amount = data.amount;
        const currency =
          typeof data.currency === 'string' && data.currency.length > 0
            ? data.currency.toLowerCase()
            : 'eur';

        if (typeof amount !== 'number' || !Number.isFinite(amount)) {
          postToWeb({
            status: 'ERROR',
            message:
              'START_PAYMENT requires numeric `amount` (minor units) or `clientSecret`.',
          });
          return;
        }

        paymentIntentResult = await createPaymentIntent({
          amount,
          currency,
        });
      }

      if (paymentIntentResult.error || !paymentIntentResult.paymentIntent) {
        postToWeb({
          status: 'ERROR',
          message: stripeErrorMessage(paymentIntentResult.error),
        });
        return;
      }

      let pi = paymentIntentResult.paymentIntent;

      const collectResult = await collectPaymentMethod({
        paymentIntent: pi,
      });

      if (collectResult.error || !collectResult.paymentIntent) {
        postToWeb({
          status: 'ERROR',
          message: stripeErrorMessage(collectResult.error),
        });
        return;
      }

      pi = collectResult.paymentIntent;

      const processResult = await processPaymentIntent({
        paymentIntent: pi,
      });

      if (processResult.error || !processResult.paymentIntent) {
        postToWeb({
          status: 'ERROR',
          message: stripeErrorMessage(processResult.error),
        });
        return;
      }

      const finalPi = processResult.paymentIntent;
      postToWeb({
        status: 'SUCCESS',
        paymentIntentId: finalPi.id,
      });
    },
    [
      collectPaymentMethod,
      createPaymentIntent,
      easyConnect,
      getConnectedReader,
      postToWeb,
      processPaymentIntent,
      retrievePaymentIntent,
    ],
  );

  const handleMessageFromWeb = useCallback(
    (event: WebViewMessageEvent) => {
      let data: WebToNativeMessage;
      try {
        data = JSON.parse(event.nativeEvent.data) as WebToNativeMessage;
      } catch {
        return;
      }

      if (data.action !== WEB_TO_NATIVE_ACTION.START_PAYMENT) {
        return;
      }

      if (paymentBusy.current) {
        postToWeb({ status: 'ERROR', message: 'Payment already in progress.' });
        return;
      }

      paymentBusy.current = true;
      void runStartPayment(data).finally(() => {
        paymentBusy.current = false;
      });
    },
    [postToWeb, runStartPayment],
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <WebView
        ref={webviewRef}
        source={{ uri: getRegiondoPosUri() }}
        onMessage={handleMessageFromWeb}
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
      logLevel="verbose"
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
