/**
 * @format
 */

import { isUrlAllowedForWebView } from '../config/webViewAllowlist';

describe('isUrlAllowedForWebView', () => {
  it('allows Regiondo account login on regiondo.net and regiondo.com', () => {
    expect(
      isUrlAllowedForWebView('https://login.regiondo.net/login'),
    ).toBe(true);
    expect(
      isUrlAllowedForWebView(
        'https://login.regiondo.net/login?login_challenge=test',
      ),
    ).toBe(true);
    expect(
      isUrlAllowedForWebView('https://login.regiondo.com/?_locale=en-GB'),
    ).toBe(true);
  });

  it('still allows POS test host', () => {
    expect(
      isUrlAllowedForWebView(
        'https://www.regiondo-test-de.de/resellers/bookings/dashboardbooking/possid/x',
      ),
    ).toBe(true);
  });
});
