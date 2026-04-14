/**
 * Stripe Terminal payment flow for START_PAYMENT (non-mock environments).
 */

import { useCallback } from 'react';
import { useStripeTerminal } from '@stripe/stripe-terminal-react-native';
import type { NativeToWebMessage } from './bridgeContract';
import type { ValidatedStartPayment } from './bridgeValidation';
import { isUnresolvedLocationId } from './bridgeValidation';
import { isMockEnvironment } from './config/environment';
import {
  MOCK_PAYMENT_SUCCESS_DELAY_MS,
  MOCK_SUCCESS_PAYMENT_INTENT_ID,
} from './config/terminalMocks';
import { getTerminalLocationIdForEnv } from './terminalConfig';
import { stripeErrorMessage } from './utils/stripeErrorMessage';

export function useRegiondoTerminalPayment(
  postToWeb: (payload: NativeToWebMessage) => void,
) {
  const {
    initialize,
    easyConnect,
    getConnectedReader,
    createPaymentIntent,
    retrievePaymentIntent,
    collectPaymentMethod,
    processPaymentIntent,
  } = useStripeTerminal();

  const runStartPayment = useCallback(
    async (data: ValidatedStartPayment) => {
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
        if (isUnresolvedLocationId(locationId)) {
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
      if ('clientSecret' in data) {
        paymentIntentResult = await retrievePaymentIntent(data.clientSecret);
      } else {
        paymentIntentResult = await createPaymentIntent({
          amount: data.amount,
          currency: data.currency,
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

  return { runStartPayment, initialize };
}
