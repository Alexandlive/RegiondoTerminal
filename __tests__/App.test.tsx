/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';

jest.mock('react-native-webview', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: View,
  };
});

jest.mock('@stripe/stripe-terminal-react-native', () => {
  const React = require('react');
  return {
    StripeTerminalProvider: ({
      children,
    }: {
      children: React.ReactNode;
    }) => React.createElement(React.Fragment, null, children),
    useStripeTerminal: () => ({
      initialize: jest.fn().mockResolvedValue({}),
      easyConnect: jest.fn(),
      getConnectedReader: jest.fn().mockResolvedValue(null),
      createPaymentIntent: jest.fn(),
      retrievePaymentIntent: jest.fn(),
      collectPaymentMethod: jest.fn(),
      processPaymentIntent: jest.fn(),
    }),
  };
});

test('renders correctly', async () => {
  await ReactTestRenderer.act(() => {
    ReactTestRenderer.create(<App />);
  });
});
